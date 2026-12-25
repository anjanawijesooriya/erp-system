import { boolean, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/**
 * A tenant is one shop/company subscribing to the platform.
 * `shopId` (= tenants.id) is the scoping column on every tenant-owned table
 * and the basis for Postgres RLS policies — see migrations/0000_*_rls.sql.
 */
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
  isActive: boolean("is_active").notNull().default(true),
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
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("branches_tenant_code_idx").on(table.tenantId, table.code)],
);
