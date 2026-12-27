import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { subscriptions } from "@erp/db/schema";
import type { PlanTier } from "./plan-tiers";
import { TRIAL_DAYS } from "./plan-pricing";
import type { DbTx } from "../tenant-context";

export type Subscription = typeof subscriptions.$inferSelect;

export async function getSubscription(tenantId: string) {
  return db.query.subscriptions.findFirst({ where: eq(subscriptions.tenantId, tenantId) });
}

export type BillingCycle = "monthly" | "lifetime";

/**
 * Every tenant should have exactly one subscription row — created at
 * onboarding on the plan/cycle the owner chose in the signup wizard, starting
 * a 14-day trial of that plan. Pass `tx` to run inside a larger transaction
 * (e.g. tenant onboarding).
 */
export async function createSubscription(
  tenantId: string,
  plan: PlanTier = "pos",
  tx?: DbTx,
  billingCycle: BillingCycle = "monthly",
) {
  const executor = tx ?? db;
  const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
  const [row] = await executor
    .insert(subscriptions)
    .values({ tenantId, plan, status: "trialing", billingCycle, trialEndsAt })
    .onConflictDoNothing()
    .returning();
  return row;
}

export async function setPlan(tenantId: string, plan: PlanTier) {
  const [row] = await db
    .update(subscriptions)
    .set({ plan, updatedAt: new Date() })
    .where(eq(subscriptions.tenantId, tenantId))
    .returning();
  return row;
}

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled";

/**
 * The status actually in effect right now, derived from the stored status
 * plus the billing cycle and paid-through date — the admin only ever picks
 * the stored `status`/`currentPeriodEnd`, this is computed everywhere else
 * (dashboards, plan gating) so a missed renewal shows up automatically
 * instead of staying "active" forever until someone notices.
 *
 * - "expired": a monthly subscription whose paid period has passed, or a
 *   trial whose 14-day `trialEndsAt` has passed with no payment recorded yet
 *   — `getPlanTier` drops these back to the free "pos" tier right away.
 * - "maintenance_due": a lifetime purchase whose free year (or last paid
 *   maintenance year) has just passed — a reminder only, inside the grace
 *   period in `LIFETIME_MAINTENANCE_GRACE_DAYS`, access is unaffected.
 * - "maintenance_overdue": the same, past the grace period — `getPlanTier`
 *   drops these back to "pos" too, same as an expired monthly plan, until
 *   the maintenance fee is recorded as paid.
 */
export type EffectiveStatus = SubscriptionStatus | "expired" | "maintenance_due" | "maintenance_overdue";

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * How long a lifetime tenant keeps full access after their maintenance fee
 * comes due before access drops to the free tier — long enough that a
 * missed reminder doesn't interrupt a business overnight, short enough to
 * actually matter. Tune here, not per-tenant.
 */
export const LIFETIME_MAINTENANCE_GRACE_DAYS = 30;
const GRACE_MS = LIFETIME_MAINTENANCE_GRACE_DAYS * 24 * 60 * 60 * 1000;

/** For a lifetime plan with no `currentPeriodEnd` set yet, support is free for a year from signup. */
export function defaultLifetimeSupportEnd(createdAt: Date): Date {
  return new Date(createdAt.getTime() + ONE_YEAR_MS);
}

export function getEffectiveStatus(
  sub:
    | Pick<Subscription, "status" | "billingCycle" | "currentPeriodEnd" | "createdAt" | "trialEndsAt">
    | null
    | undefined,
): EffectiveStatus {
  if (!sub) return "trialing";
  if (sub.status === "canceled") return sub.status;
  if (sub.status === "trialing") {
    if (sub.trialEndsAt && sub.trialEndsAt < new Date()) return "expired";
    return sub.status;
  }

  const now = new Date();
  const periodEnd =
    sub.currentPeriodEnd ??
    (sub.billingCycle === "lifetime" ? defaultLifetimeSupportEnd(sub.createdAt) : null);

  if (sub.billingCycle === "lifetime") {
    if (!periodEnd || periodEnd >= now) return "active";
    const overdueMs = now.getTime() - periodEnd.getTime();
    return overdueMs > GRACE_MS ? "maintenance_overdue" : "maintenance_due";
  }

  // monthly
  if (periodEnd && periodEnd < now) return "expired";
  return sub.status as SubscriptionStatus;
}

export interface BillingUpdateInput {
  plan: PlanTier;
  status: SubscriptionStatus;
  billingCycle: BillingCycle;
  /** Amount the tenant paid, as a plain decimal string (e.g. "4500.00") — empty/undefined clears it. */
  amount?: string;
  currency: string;
  /** ISO date (yyyy-mm-dd) the paid period runs through — empty/undefined clears it. */
  currentPeriodEnd?: string;
}

/**
 * Records a manually-collected payment against a tenant's subscription —
 * there's no live payment gateway wired up yet (see README "Platform admin &
 * SaaS platform notes"), so a platform admin enters what was actually paid
 * (outside the app) here: tier, status, billing cycle, amount, currency, and
 * how far the paid period runs. This is the one place besides onboarding
 * that writes to `subscriptions`.
 */
export async function updateBilling(tenantId: string, input: BillingUpdateInput) {
  const [row] = await db
    .update(subscriptions)
    .set({
      plan: input.plan,
      status: input.status,
      billingCycle: input.billingCycle,
      amount: input.amount ? input.amount : null,
      currency: input.currency,
      currentPeriodEnd: input.currentPeriodEnd ? new Date(input.currentPeriodEnd) : null,
      updatedAt: new Date(),
    })
    .where(eq(subscriptions.tenantId, tenantId))
    .returning();
  return row;
}

/**
 * Tenants without a subscription row (shouldn't normally happen) default to
 * the most restrictive tier. A monthly subscription past its paid-through
 * date is treated the same way — access reverts to the free POS tier until
 * it's renewed. A lifetime purchase keeps its tier through its maintenance
 * grace period too; only once that grace period passes does it drop to POS
 * as well, until the maintenance fee is recorded as paid.
 */
export async function getPlanTier(tenantId: string): Promise<PlanTier> {
  const sub = await getSubscription(tenantId);
  if (!sub) return "pos";
  const effective = getEffectiveStatus(sub);
  if (effective === "expired" || effective === "maintenance_overdue") return "pos";
  return (sub.plan as PlanTier) ?? "pos";
}
