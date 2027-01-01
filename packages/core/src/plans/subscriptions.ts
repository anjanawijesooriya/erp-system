import { desc, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { paymentRecords, subscriptions } from "@erp/db/schema";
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
 * Every plan tier costs money (see PLAN_PRICING) — there's no free tier to
 * quietly fall back to — so any status below where payment has actually
 * lapsed is a hard lock (see isAccessLocked), not just a downgrade:
 *
 * - "trial_expired": the 14-day free trial ran out with no payment recorded.
 * - "expired": a monthly subscription's paid period has passed with no
 *   renewal recorded.
 * - "maintenance_due": a lifetime purchase whose free year (or last paid
 *   maintenance year) has just passed — a reminder only, inside the grace
 *   period in `LIFETIME_MAINTENANCE_GRACE_DAYS`, access is unaffected.
 * - "maintenance_overdue": the same, past the grace period.
 *
 * All three locked cases resolve the moment a platform admin records a
 * payment (status becomes "active" again) — getEffectiveStatus is computed
 * fresh on every check, nothing needs to be manually "unlocked".
 */
export type EffectiveStatus = SubscriptionStatus | "trial_expired" | "expired" | "maintenance_due" | "maintenance_overdue";

/** Statuses where the tenant should be blocked from the app entirely — every plan tier is paid, so there's no free tier to fall back to. */
export function isAccessLocked(status: EffectiveStatus): boolean {
  return status === "trial_expired" || status === "expired" || status === "maintenance_overdue";
}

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

/**
 * The trial's real end date — falls back to `createdAt + TRIAL_DAYS` for
 * subscription rows created before `trialEndsAt` was tracked, so a legacy
 * trial still expires (and still has a date to show in the admin UI)
 * instead of running forever.
 */
export function effectiveTrialEndsAt(sub: Pick<Subscription, "createdAt" | "trialEndsAt">): Date {
  return sub.trialEndsAt ?? new Date(sub.createdAt.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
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
    if (effectiveTrialEndsAt(sub) < new Date()) return "trial_expired";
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
  /** Platform admin's email, for the payment-history audit trail — only used when `amount` is given. */
  recordedBy?: string;
}

/**
 * Records a manually-collected payment against a tenant's subscription —
 * there's no live payment gateway wired up yet (see README "Platform admin &
 * SaaS platform notes"), so a platform admin enters what was actually paid
 * (outside the app) here: tier, status, billing cycle, amount, currency, and
 * how far the paid period runs. This is the one place besides onboarding
 * that writes to `subscriptions`. Whenever an amount is given, it's also
 * appended to `payment_records` — `subscriptions` only holds the latest
 * state, so that table is the only history of what was actually paid when.
 */
export async function updateBilling(tenantId: string, input: BillingUpdateInput) {
  const periodEnd = input.currentPeriodEnd ? new Date(input.currentPeriodEnd) : null;

  const [row] = await db
    .update(subscriptions)
    .set({
      plan: input.plan,
      status: input.status,
      billingCycle: input.billingCycle,
      amount: input.amount ? input.amount : null,
      currency: input.currency,
      currentPeriodEnd: periodEnd,
      updatedAt: new Date(),
    })
    .where(eq(subscriptions.tenantId, tenantId))
    .returning();

  if (input.amount) {
    await db.insert(paymentRecords).values({
      tenantId,
      plan: input.plan,
      billingCycle: input.billingCycle,
      amount: input.amount,
      currency: input.currency,
      periodEnd,
      recordedBy: input.recordedBy ?? null,
    });
  }

  return row;
}

export type PaymentRecord = typeof paymentRecords.$inferSelect;

/** Every payment recorded across all tenants, newest first — the platform admin's payment-history view. */
export async function listPaymentHistory(): Promise<(PaymentRecord & { tenantName: string; tenantSlug: string })[]> {
  const rows = await db.query.paymentRecords.findMany({
    orderBy: desc(paymentRecords.createdAt),
    with: { tenant: { columns: { name: true, slug: true } } },
  });
  return rows.map(({ tenant, ...rest }) => ({ ...rest, tenantName: tenant.name, tenantSlug: tenant.slug }));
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
  if (effective === "expired" || effective === "maintenance_overdue" || effective === "trial_expired") return "pos";
  return (sub.plan as PlanTier) ?? "pos";
}
