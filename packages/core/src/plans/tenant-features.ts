import { and, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenantFeatures } from "@erp/db/schema";
import type { DbTx } from "../tenant-context";

/**
 * Business-vertical modules a tenant turns on/off independently of their paid
 * plan tier (see plan-tiers.ts's ModuleKey for the separate, tier-gated axis).
 * Keep this list in sync with packages/db/src/schema/tenants.ts's
 * tenantFeatureEnum.
 */
export type TenantFeatureKey =
  | "service_jobs"
  | "estimates"
  | "appointments"
  | "returnable_deposits"
  | "loyalty_program"
  | "gift_vouchers"
  | "project_costing"
  | "multi_option_quotes"
  | "route_distribution"
  | "courier_integrations"
  | "subcontracting";

export const TENANT_FEATURE_KEYS: TenantFeatureKey[] = [
  "service_jobs",
  "estimates",
  "appointments",
  "returnable_deposits",
  "loyalty_program",
  "gift_vouchers",
  "project_costing",
  "multi_option_quotes",
  "route_distribution",
  "courier_integrations",
  "subcontracting",
];

/**
 * Starting flags applied when a tenant picks a business type at signup.
 * Purely a default — every flag stays individually toggleable afterward.
 *
 * Keys MUST match the actual `businessType` values tenants can sign up
 * with — see `onboardingInput.businessType` in
 * packages/core/src/tenants/onboarding.ts and the chart-of-accounts
 * templates in accounting/chart-of-accounts-templates.ts, which use this
 * same vocabulary. A preset keyed on a type nobody can actually pick is a
 * silent no-op for every tenant of that type.
 */
export const BUSINESS_TYPE_PRESETS: Record<string, TenantFeatureKey[]> = {
  hardware: ["returnable_deposits"],
  pharmacy: ["loyalty_program"],
  grocery: ["loyalty_program", "gift_vouchers"],
  textile: ["appointments", "estimates", "project_costing"],
  wholesale: ["route_distribution", "courier_integrations"],
  restaurant: ["loyalty_program"],
  electronics: ["service_jobs", "estimates"],
  automotive: ["service_jobs", "estimates", "appointments"],
  salon: ["appointments", "loyalty_program"],
  construction: ["estimates", "project_costing", "subcontracting"],
  bakery: ["loyalty_program", "gift_vouchers"],
};

export const TENANT_FEATURE_META: Record<TenantFeatureKey, { label: string; description: string }> = {
  service_jobs: {
    label: "Service jobs",
    description: "Repair/service job tickets — equipment intake, technician assignment, parts & labor billing.",
  },
  estimates: {
    label: "Estimates",
    description: "Pre-sales cost estimates with damage photos, converting into an invoice once approved.",
  },
  appointments: {
    label: "Appointments",
    description: "A booking calendar for scheduling customer appointments.",
  },
  returnable_deposits: {
    label: "Returnable item deposits",
    description: "Track security deposits on returnable items (e.g. gas cylinders, crates, bottles).",
  },
  loyalty_program: {
    label: "Loyalty program",
    description: "Reward points on sales, redeemable against future purchases.",
  },
  gift_vouchers: {
    label: "Gift vouchers",
    description: "Issue and redeem gift vouchers at POS and on invoices.",
  },
  project_costing: {
    label: "Project costing",
    description: "Tag invoices and expenses with a project for job-costing reports.",
  },
  multi_option_quotes: {
    label: "Multi-option quotations",
    description: "Offer a customer several priced package options within a single quotation.",
  },
  route_distribution: {
    label: "Route distribution",
    description: "Delivery routes and driver dispatch for wholesale/distribution sales.",
  },
  courier_integrations: {
    label: "Courier integrations",
    description: "Sync parcel pickup and tracking with third-party courier partners.",
  },
  subcontracting: {
    label: "Subcontracting",
    description: "Issue raw materials to a processor/supplier and track settlement against their GRNs.",
  },
};

export async function getEnabledFeatures(tenantId: string): Promise<Set<TenantFeatureKey>> {
  const rows = await db
    .select({ feature: tenantFeatures.feature, enabled: tenantFeatures.enabled })
    .from(tenantFeatures)
    .where(eq(tenantFeatures.tenantId, tenantId));

  return new Set(rows.filter((r) => r.enabled).map((r) => r.feature as TenantFeatureKey));
}

export async function hasFeature(tenantId: string, feature: TenantFeatureKey): Promise<boolean> {
  const [row] = await db
    .select({ enabled: tenantFeatures.enabled })
    .from(tenantFeatures)
    .where(and(eq(tenantFeatures.tenantId, tenantId), eq(tenantFeatures.feature, feature)));

  return row?.enabled ?? false;
}

export class FeatureNotEnabledError extends Error {
  constructor(feature: TenantFeatureKey) {
    super(`The "${feature}" feature isn't enabled for this tenant.`);
    this.name = "FeatureNotEnabledError";
  }
}

/** Use at the top of a page/server action for a business-vertical module (e.g. Service Jobs). */
export async function assertFeature(tenantId: string, feature: TenantFeatureKey): Promise<void> {
  if (!(await hasFeature(tenantId, feature))) {
    throw new FeatureNotEnabledError(feature);
  }
}

/**
 * Turns a single feature on/off for a tenant — self-serve Settings toggle
 * or admin-assisted. Pass `tx` to run as part of a larger transaction (e.g.
 * tenant onboarding); omit it to run standalone against `db` directly.
 */
export async function setTenantFeature(
  tenantId: string,
  feature: TenantFeatureKey,
  enabled: boolean,
  tx?: DbTx,
): Promise<void> {
  const executor = tx ?? db;
  await executor
    .insert(tenantFeatures)
    .values({ tenantId, feature, enabled })
    .onConflictDoUpdate({
      target: [tenantFeatures.tenantId, tenantFeatures.feature],
      set: { enabled, updatedAt: new Date() },
    });
}

/** Applies a business type's default flags to a newly created tenant. No-op for an unknown type. */
export async function applyBusinessTypePreset(
  tenantId: string,
  businessType: string | null | undefined,
  tx?: DbTx,
): Promise<void> {
  const preset = businessType ? BUSINESS_TYPE_PRESETS[businessType] : undefined;
  if (!preset) return;

  for (const feature of preset) {
    await setTenantFeature(tenantId, feature, true, tx);
  }
}
