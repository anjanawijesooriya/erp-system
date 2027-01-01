import { boolean, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/**
 * A tenant is one shop/company subscribing to the platform.
 * `shopId` (= tenants.id) is the scoping column on every tenant-owned table
 * and the basis for Postgres RLS policies — see migrations/0000_*_rls.sql.
 */
/**
 * How "stock value on hand" is costed tenant-wide (reports/stock-valuation.ts).
 * "weighted_average": stockBalances.averageCost, rolled forward on every
 * "in" movement (the default, and the only method stockBalances itself
 * ever stores). "latest_cost": each variant's most recent "in" movement's
 * unitCost, read from the stockMovements ledger instead — no extra column
 * needed since the ledger already carries it.
 */
export const inventoryValuationMethodEnum = pgEnum("inventory_valuation_method", ["weighted_average", "latest_cost"]);

export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  businessType: text("business_type"), // e.g. "hardware", "pharmacy", "grocery_wholesale"
  // Recipient for the daily owner SMS summary (Phase 7) — E.164, e.g. "+94771234567".
  ownerPhone: text("owner_phone"),
  // Daily summary email (Phase 7) — on by default; dailySummaryEmail overrides
  // the recipient (defaults to the Owner user's own login email when null).
  dailySummaryEmailEnabled: boolean("daily_summary_email_enabled").notNull().default(true),
  dailySummaryEmail: text("daily_summary_email"),
  inventoryValuationMethod: inventoryValuationMethodEnum("inventory_valuation_method").notNull().default("weighted_average"),
  // When false, deletes of customers/suppliers/products skip the recycle bin and
  // are rejected outright instead (see recycle-bin/index.ts) — Nexora never
  // silently hard-deletes referenced master data, unlike AsipBook's "off = permanent".
  recycleBinEnabled: boolean("recycle_bin_enabled").notNull().default(true),
  // Platform admin's manual kill switch — blocks every user of this tenant
  // from the app entirely (see isAccessLocked-style check in (app)/layout.tsx),
  // independent of subscription status. `lockedReason` is shown to the
  // tenant on the lock screen.
  isActive: boolean("is_active").notNull().default(true),
  lockedReason: text("locked_reason"),
  // Per-tenant scheduled maintenance window — same idea as platformSettings
  // but scoped to one shop (e.g. migrating just their data). `maintenanceUntil`
  // is an informational ETA only; the admin turning maintenanceMode back off
  // is what actually restores access.
  maintenanceMode: boolean("maintenance_mode").notNull().default(false),
  maintenanceMessage: text("maintenance_message"),
  maintenanceUntil: timestamp("maintenance_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Business-vertical modules a tenant can turn on/off independently of their
 * paid plan tier (see packages/core/src/plans/plan-tiers.ts for the separate,
 * tier-gated ModuleKey axis). Keep this list in sync with
 * packages/core/src/plans/tenant-features.ts's TenantFeatureKey type.
 */
export const tenantFeatureEnum = pgEnum("tenant_feature", [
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
]);

export const tenantFeatures = pgTable(
  "tenant_features",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    feature: tenantFeatureEnum("feature").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("tenant_features_tenant_feature_idx").on(table.tenantId, table.feature)],
);

/**
 * How a non-head-office branch's stock is kept in step with head office's.
 * "none": fully independent — the branch's own GRNs/sales/transfers are the
 * only thing that ever change its stock (the default). "sync_with_main":
 * the branch can be mirrored to head office's stock levels on demand, one
 * branch at a time, from Warehouses & branches. "sync_all": included
 * whenever a tenant runs a tenant-wide "sync all branches" pass. The
 * catalog itself (products/variants) is always shared tenant-wide — this
 * only governs on-hand quantities, which are already tracked separately
 * per branch's warehouse(s).
 */
export const branchStockSyncModeEnum = pgEnum("branch_stock_sync_mode", [
  "none",
  "sync_with_main",
  "sync_all",
]);

export const branches = pgTable(
  "branches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(), // short code used in document numbers, e.g. "COL"
    address: text("address"),
    isHeadOffice: boolean("is_head_office").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    stockSyncMode: branchStockSyncModeEnum("stock_sync_mode").notNull().default("none"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("branches_tenant_code_idx").on(table.tenantId, table.code)],
);
