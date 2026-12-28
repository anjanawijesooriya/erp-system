import { relations } from "drizzle-orm";
import { integer, numeric, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * The three tiers from the build plan's "Plans and feature flags" section:
 * POS (sales, basic stock, daily reports), Business (+ purchasing, credit
 * customers/suppliers, multi-branch), ERP (+ full accounting, cheques/PDC,
 * payroll, advanced reports). Module access and limits per tier live in
 * packages/core/src/plans/plan-tiers.ts, not here — this column is just
 * which tier a tenant is on.
 */
export const planTierEnum = pgEnum("plan_tier", ["pos", "business", "erp"]);

/**
 * "monthly" renews every period — `currentPeriodEnd` is the paid-through
 * date, and once it's passed the tenant's effective plan tier drops back to
 * "pos" until renewed (see getEffectiveStatus/getPlanTier in
 * packages/core/src/plans). "lifetime" is a one-time purchase that never
 * expires the plan itself; `currentPeriodEnd` instead tracks the paid-through
 * date for the *maintenance* fee, which only starts after a year of free
 * support (see getEffectiveStatus) — missing it never revokes access, it's
 * just a reminder.
 */
export const billingCycleEnum = pgEnum("billing_cycle", ["monthly", "lifetime"]);

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" })
    .unique(),
  plan: planTierEnum("plan").notNull().default("pos"),
  status: text("status").notNull().default("trialing"), // trialing | active | past_due | canceled
  billingCycle: billingCycleEnum("billing_cycle").notNull().default("monthly"),
  payhereRecurringToken: text("payhere_recurring_token"),
  amount: numeric("amount", { precision: 12, scale: 2 }),
  currency: text("currency").notNull().default("LKR"),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  /** End of the 14-day free trial — once passed with status still "trialing", access drops to the free POS tier (see getEffectiveStatus). Null for a subscription created outside the self-service signup wizard. */
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One row per payment a platform admin records against a tenant via
 * updateBilling() — `subscriptions` only ever holds the *current* billing
 * state, so this is the append-only ledger behind the admin's "payment
 * history" view. Written automatically whenever a payment amount is given,
 * never edited or deleted afterward.
 */
export const paymentRecords = pgTable("payment_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  plan: planTierEnum("plan").notNull(),
  billingCycle: billingCycleEnum("billing_cycle").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("LKR"),
  /** The subscription's currentPeriodEnd as of this payment — what the amount was meant to cover through. */
  periodEnd: timestamp("period_end", { withTimezone: true }),
  /** Platform admin's email, for an audit trail of who recorded it. */
  recordedBy: text("recorded_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const paymentRecordsRelations = relations(paymentRecords, ({ one }) => ({
  tenant: one(tenants, { fields: [paymentRecords.tenantId], references: [tenants.id] }),
}));

/**
 * A pending self-service signup, created at "enter your details" and
 * discarded once the tenant is actually provisioned (or left to expire) —
 * nothing in `users`/`tenants` exists until the OTP is verified, a password
 * is set, and a plan is chosen, so an abandoned signup leaves no half-made
 * account behind.
 */
export const signupVerifications = pgTable("signup_verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerName: text("owner_name").notNull(),
  ownerEmail: text("owner_email").notNull(),
  otpHash: text("otp_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
