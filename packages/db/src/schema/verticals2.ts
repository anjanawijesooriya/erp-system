import { relations } from "drizzle-orm";
import { jsonb, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";
import { users } from "./users";
import { customers } from "./parties";
import { productVariants } from "./catalog";

/**
 * Remaining minimal modules behind the business-vertical feature flags
 * (see packages/core/src/plans/tenant-features.ts): service_jobs,
 * estimates, gift_vouchers, project_costing, multi_option_quotes,
 * courier_integrations. Same shape as deposits.ts/verticals.ts — one small
 * real module per flag rather than a visibility toggle over nothing.
 */

// --- Service jobs --------------------------------------------------------

export const serviceJobStatusEnum = pgEnum("service_job_status", [
  "open",
  "in_progress",
  "completed",
  "cancelled",
]);

export const serviceJobs = pgTable("service_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "restrict" }),
  itemDescription: text("item_description").notNull(),
  status: serviceJobStatusEnum("status").notNull().default("open"),
  note: text("note"),
  // Tenant-defined extra fields (see packages/core/src/custom-fields) — e.g.
  // vehicle plate/model for an auto-repair tenant, device IMEI for an
  // electronics-repair tenant. Keyed by customFieldDefinitions.fieldKey.
  customFieldValues: jsonb("custom_field_values").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceJobsRelations = relations(serviceJobs, ({ one, many }) => ({
  customer: one(customers, { fields: [serviceJobs.customerId], references: [customers.id] }),
  lines: many(serviceJobLines),
  equipment: many(serviceJobEquipment),
}));

/** A piece of equipment the customer dropped off for diagnostic/repair — distinct from itemDescription, which is the job's own one-line summary. Protected transitively through serviceJobId (cascade delete), same as other line tables. */
export const serviceJobEquipment = pgTable("service_job_equipment", {
  id: uuid("id").primaryKey().defaultRandom(),
  serviceJobId: uuid("service_job_id")
    .notNull()
    .references(() => serviceJobs.id, { onDelete: "cascade" }),
  productName: text("product_name").notNull(),
  brand: text("brand"),
  model: text("model"),
  serialNo: text("serial_no"),
  warrantyNo: text("warranty_no"),
  defectType: text("defect_type"),
  remarks: text("remarks"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceJobEquipmentRelations = relations(serviceJobEquipment, ({ one }) => ({
  serviceJob: one(serviceJobs, { fields: [serviceJobEquipment.serviceJobId], references: [serviceJobs.id] }),
}));

/** A part or service charged against a service job — qty × unitPrice, optionally tied to a catalog item and a technician. Protected transitively through serviceJobId (cascade delete), same as other line tables. */
export const serviceJobLines = pgTable("service_job_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  serviceJobId: uuid("service_job_id")
    .notNull()
    .references(() => serviceJobs.id, { onDelete: "cascade" }),
  productVariantId: uuid("product_variant_id").references(() => productVariants.id, { onDelete: "set null" }),
  description: text("description").notNull(),
  qty: numeric("qty", { precision: 14, scale: 4 }).notNull().default("1"),
  unitPrice: numeric("unit_price", { precision: 14, scale: 4 }).notNull().default("0"),
  technicianUserId: uuid("technician_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceJobLinesRelations = relations(serviceJobLines, ({ one }) => ({
  serviceJob: one(serviceJobs, { fields: [serviceJobLines.serviceJobId], references: [serviceJobs.id] }),
  productVariant: one(productVariants, { fields: [serviceJobLines.productVariantId], references: [productVariants.id] }),
  technician: one(users, { fields: [serviceJobLines.technicianUserId], references: [users.id] }),
}));

// --- Estimates -------------------------------------------------------------

export const estimateStatusEnum = pgEnum("estimate_status", ["draft", "approved", "rejected"]);

export const estimates = pgTable("estimates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "restrict" }),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  insuranceCompany: text("insurance_company"),
  status: estimateStatusEnum("status").notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const estimatesRelations = relations(estimates, ({ one, many }) => ({
  customer: one(customers, { fields: [estimates.customerId], references: [customers.id] }),
  lines: many(estimateLines),
}));

/** An itemized repair/part line under an estimate — informational detail; the estimate's own `amount` stays the quoted total, same relationship as a service job's itemDescription vs its charged lines. Protected transitively through estimateId (cascade delete). */
export const estimateLines = pgTable("estimate_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  estimateId: uuid("estimate_id")
    .notNull()
    .references(() => estimates.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  qty: numeric("qty", { precision: 14, scale: 4 }).notNull().default("1"),
  unitPrice: numeric("unit_price", { precision: 14, scale: 4 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const estimateLinesRelations = relations(estimateLines, ({ one }) => ({
  estimate: one(estimates, { fields: [estimateLines.estimateId], references: [estimates.id] }),
}));

// --- Gift vouchers -----------------------------------------------------

export const giftVoucherStatusEnum = pgEnum("gift_voucher_status", ["active", "redeemed", "expired"]);

export const giftVouchers = pgTable(
  "gift_vouchers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    initialAmount: numeric("initial_amount", { precision: 14, scale: 2 }).notNull(),
    balance: numeric("balance", { precision: 14, scale: 2 }).notNull(),
    status: giftVoucherStatusEnum("status").notNull().default("active"),
    issuedToCustomerId: uuid("issued_to_customer_id").references(() => customers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("gift_vouchers_tenant_code_idx").on(table.tenantId, table.code)],
);

export const giftVouchersRelations = relations(giftVouchers, ({ one }) => ({
  issuedToCustomer: one(customers, { fields: [giftVouchers.issuedToCustomerId], references: [customers.id] }),
}));

// --- Project costing ---------------------------------------------------

export const projectStatusEnum = pgEnum("project_status", ["active", "closed"]);

export const costingProjects = pgTable("costing_projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id").references(() => customers.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  budget: numeric("budget", { precision: 14, scale: 2 }),
  status: projectStatusEnum("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const costingProjectsRelations = relations(costingProjects, ({ one }) => ({
  customer: one(customers, { fields: [costingProjects.customerId], references: [customers.id] }),
}));

// --- Multi-option quotations ---------------------------------------------

export const multiOptionQuotes = pgTable("multi_option_quotes", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "restrict" }),
  title: text("title").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const multiOptionQuoteOptions = pgTable("multi_option_quote_options", {
  id: uuid("id").primaryKey().defaultRandom(),
  quoteId: uuid("quote_id")
    .notNull()
    .references(() => multiOptionQuotes.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  price: numeric("price", { precision: 14, scale: 2 }).notNull(),
  description: text("description"),
});

export const multiOptionQuotesRelations = relations(multiOptionQuotes, ({ one, many }) => ({
  customer: one(customers, { fields: [multiOptionQuotes.customerId], references: [customers.id] }),
  options: many(multiOptionQuoteOptions),
}));

export const multiOptionQuoteOptionsRelations = relations(multiOptionQuoteOptions, ({ one }) => ({
  quote: one(multiOptionQuotes, { fields: [multiOptionQuoteOptions.quoteId], references: [multiOptionQuotes.id] }),
}));

// --- Courier integrations (shipment tracking) ---------------------------

export const shipmentStatusEnum = pgEnum("shipment_status", ["booked", "in_transit", "delivered", "failed"]);

export const shipments = pgTable("shipments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "restrict" }),
  courierName: text("courier_name").notNull(),
  trackingNumber: text("tracking_number"),
  status: shipmentStatusEnum("status").notNull().default("booked"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const shipmentsRelations = relations(shipments, ({ one }) => ({
  customer: one(customers, { fields: [shipments.customerId], references: [customers.id] }),
}));
