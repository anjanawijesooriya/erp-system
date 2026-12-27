import { boolean, integer, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

const partyColumns = {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  code: text("code"), // optional, tenant-assigned short code
  name: text("name").notNull(),
  phone: text("phone"),
  email: text("email"),
  address: text("address"),
  taxId: text("tax_id"),
  creditLimit: numeric("credit_limit", { precision: 14, scale: 4 }).notNull().default("0"),
  creditTermDays: integer("credit_term_days").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  deletedByUserId: uuid("deleted_by_user_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const customers = pgTable(
  "customers",
  {
    ...partyColumns,
    /** Retail vs. wholesale price book selection — a future pricing-tier feature can key off this; for now it's informational and drives the default discount's framing. */
    pricingCategory: text("pricing_category").notNull().default("retail"),
    /** Free-text grouping (e.g. "VIP", "Corporate") distinct from pricingCategory, which is strictly retail/wholesale. */
    customerCategory: text("customer_category"),
    /** Delivery route grouping, for route-based delivery planning. */
    distributionRoute: text("distribution_route"),
    /** Tenant-facing index/reference number shown on a route sheet, distinct from the internal `code`. */
    customerIndexNumber: text("customer_index_number"),
    /** Applied automatically wherever this customer is selected (POS, invoices, quotations) — on top of any manually entered discount. */
    defaultDiscountPercent: numeric("default_discount_percent", { precision: 5, scale: 2 }).notNull().default("0"),
    gpsLat: numeric("gps_lat", { precision: 9, scale: 6 }),
    gpsLng: numeric("gps_lng", { precision: 9, scale: 6 }),
  },
  (table) => [uniqueIndex("customers_tenant_code_idx").on(table.tenantId, table.code)],
);

export const suppliers = pgTable(
  "suppliers",
  { ...partyColumns },
  (table) => [uniqueIndex("suppliers_tenant_code_idx").on(table.tenantId, table.code)],
);
