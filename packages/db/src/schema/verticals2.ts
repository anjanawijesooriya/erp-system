import { relations } from "drizzle-orm";
import { boolean, jsonb, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { tenants, branches } from "./tenants";
import { users } from "./users";
import { customers, suppliers } from "./parties";
import { productVariants } from "./catalog";
import { warehouses } from "./inventory";
import { salesInvoices } from "./sales";
import { paymentMethodEnum } from "./shared";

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
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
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
  branch: one(branches, { fields: [serviceJobs.branchId], references: [branches.id] }),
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

export const estimateStatusEnum = pgEnum("estimate_status", ["draft", "approved", "rejected", "invoiced"]);

export const estimates = pgTable("estimates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "restrict" }),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  insuranceCompany: text("insurance_company"),
  status: estimateStatusEnum("status").notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const estimatesRelations = relations(estimates, ({ one, many }) => ({
  customer: one(customers, { fields: [estimates.customerId], references: [customers.id] }),
  branch: one(branches, { fields: [estimates.branchId], references: [branches.id] }),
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
    branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
    code: text("code").notNull(),
    initialAmount: numeric("initial_amount", { precision: 14, scale: 2 }).notNull(),
    balance: numeric("balance", { precision: 14, scale: 2 }).notNull(),
    status: giftVoucherStatusEnum("status").notNull().default("active"),
    issuedToCustomerId: uuid("issued_to_customer_id").references(() => customers.id, { onDelete: "set null" }),
    /** How the customer paid for the voucher itself — drives which asset account issuing it debits (see postGiftVoucherIssueJournal). Nullable: existing rows predate this. */
    issuedPaymentMethod: paymentMethodEnum("issued_payment_method"),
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

export const costingProjectsRelations = relations(costingProjects, ({ one, many }) => ({
  customer: one(customers, { fields: [costingProjects.customerId], references: [customers.id] }),
  materialIssues: many(materialIssues),
}));

/**
 * Stock issued against a project (or directly to a customer) for later
 * billing — matches AsipBook's Material Issue Notes. Posts a stock
 * movement immediately per line (material_issue_out), same timing as a
 * delivery or stock adjustment; `status` is manual/tracking-only — this
 * doesn't auto-generate or link an invoice.
 */
export const materialIssueStatusEnum = pgEnum("material_issue_status", [
  "issued",
  "partially_invoiced",
  "fully_invoiced",
]);

export const materialIssues = pgTable("material_issues", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").references(() => costingProjects.id, { onDelete: "set null" }),
  customerId: uuid("customer_id").references(() => customers.id, { onDelete: "set null" }),
  warehouseId: uuid("warehouse_id")
    .notNull()
    .references(() => warehouses.id, { onDelete: "restrict" }),
  status: materialIssueStatusEnum("status").notNull().default("issued"),
  note: text("note"),
  createdByUserId: uuid("created_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const materialIssuesRelations = relations(materialIssues, ({ one, many }) => ({
  project: one(costingProjects, { fields: [materialIssues.projectId], references: [costingProjects.id] }),
  customer: one(customers, { fields: [materialIssues.customerId], references: [customers.id] }),
  warehouse: one(warehouses, { fields: [materialIssues.warehouseId], references: [warehouses.id] }),
  lines: many(materialIssueLines),
}));

export const materialIssueLines = pgTable("material_issue_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  materialIssueId: uuid("material_issue_id")
    .notNull()
    .references(() => materialIssues.id, { onDelete: "cascade" }),
  productVariantId: uuid("product_variant_id")
    .notNull()
    .references(() => productVariants.id, { onDelete: "restrict" }),
  qty: numeric("qty", { precision: 14, scale: 4 }).notNull(),
  unitCost: numeric("unit_cost", { precision: 14, scale: 4 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const materialIssueLinesRelations = relations(materialIssueLines, ({ one }) => ({
  materialIssue: one(materialIssues, { fields: [materialIssueLines.materialIssueId], references: [materialIssues.id] }),
  productVariant: one(productVariants, { fields: [materialIssueLines.productVariantId], references: [productVariants.id] }),
}));

// --- Supplier material issues (subcontracting) ----------------------------

/**
 * Raw materials sent to a processor/supplier for subcontracted work (e.g. a
 * garment factory sending fabric to a stitching unit) — matches AsipBook's
 * Supplier Material Issues. Posts a stock movement out immediately, same as
 * materialIssues. `settlementStatus` is manual/tracking-only: actually
 * deducting the issued value from the supplier's finished-goods GRN cost is
 * a manual step on the GRN, not automated here.
 */
export const supplierMaterialIssueStatusEnum = pgEnum("supplier_material_issue_status", [
  "pending",
  "partially_settled",
  "fully_settled",
  "cancelled",
]);

export const supplierMaterialIssues = pgTable("supplier_material_issues", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  supplierId: uuid("supplier_id")
    .notNull()
    .references(() => suppliers.id, { onDelete: "restrict" }),
  warehouseId: uuid("warehouse_id")
    .notNull()
    .references(() => warehouses.id, { onDelete: "restrict" }),
  settlementStatus: supplierMaterialIssueStatusEnum("settlement_status").notNull().default("pending"),
  note: text("note"),
  createdByUserId: uuid("created_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const supplierMaterialIssuesRelations = relations(supplierMaterialIssues, ({ one, many }) => ({
  supplier: one(suppliers, { fields: [supplierMaterialIssues.supplierId], references: [suppliers.id] }),
  warehouse: one(warehouses, { fields: [supplierMaterialIssues.warehouseId], references: [warehouses.id] }),
  lines: many(supplierMaterialIssueLines),
}));

export const supplierMaterialIssueLines = pgTable("supplier_material_issue_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  supplierMaterialIssueId: uuid("supplier_material_issue_id")
    .notNull()
    .references(() => supplierMaterialIssues.id, { onDelete: "cascade" }),
  productVariantId: uuid("product_variant_id")
    .notNull()
    .references(() => productVariants.id, { onDelete: "restrict" }),
  qty: numeric("qty", { precision: 14, scale: 4 }).notNull(),
  unitCost: numeric("unit_cost", { precision: 14, scale: 4 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const supplierMaterialIssueLinesRelations = relations(supplierMaterialIssueLines, ({ one }) => ({
  supplierMaterialIssue: one(supplierMaterialIssues, {
    fields: [supplierMaterialIssueLines.supplierMaterialIssueId],
    references: [supplierMaterialIssues.id],
  }),
  productVariant: one(productVariants, { fields: [supplierMaterialIssueLines.productVariantId], references: [productVariants.id] }),
}));

// --- Spare part requests (service job store/supervisor approval) ---------

/**
 * A technician's request for a spare part against a service job, routed
 * through a store-approval step before the part is issued (stock deducted)
 * and charged onto the job — matches AsipBook's Store Approvals screen.
 * Simplified to a single approval tier (pending → approved → issued/
 * rejected); AsipBook's extra supervisor tier for high-value parts is
 * skipped as unnecessary process weight for a first pass.
 */
export const sparePartRequestStatusEnum = pgEnum("spare_part_request_status", [
  "pending",
  "approved",
  "rejected",
  "issued",
]);

export const sparePartRequests = pgTable("spare_part_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  serviceJobId: uuid("service_job_id")
    .notNull()
    .references(() => serviceJobs.id, { onDelete: "cascade" }),
  productVariantId: uuid("product_variant_id")
    .notNull()
    .references(() => productVariants.id, { onDelete: "restrict" }),
  warehouseId: uuid("warehouse_id")
    .notNull()
    .references(() => warehouses.id, { onDelete: "restrict" }),
  requestedQty: numeric("requested_qty", { precision: 14, scale: 4 }).notNull(),
  technicianUserId: uuid("technician_user_id").references(() => users.id, { onDelete: "set null" }),
  status: sparePartRequestStatusEnum("status").notNull().default("pending"),
  note: text("note"),
  createdByUserId: uuid("created_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sparePartRequestsRelations = relations(sparePartRequests, ({ one }) => ({
  serviceJob: one(serviceJobs, { fields: [sparePartRequests.serviceJobId], references: [serviceJobs.id] }),
  productVariant: one(productVariants, { fields: [sparePartRequests.productVariantId], references: [productVariants.id] }),
  warehouse: one(warehouses, { fields: [sparePartRequests.warehouseId], references: [warehouses.id] }),
  technician: one(users, { fields: [sparePartRequests.technicianUserId], references: [users.id] }),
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

/** "manual" covers any courier typed into courierName with no configured integration. */
export const courierProviderEnum = pgEnum("courier_provider", ["manual", "fardar", "koombiyo", "dhl"]);

export const shipments = pgTable("shipments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "restrict" }),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  invoiceId: uuid("invoice_id").references(() => salesInvoices.id, { onDelete: "set null" }),
  courierName: text("courier_name").notNull(),
  provider: courierProviderEnum("provider").notNull().default("manual"),
  trackingNumber: text("tracking_number"),
  destinationAddress: text("destination_address"),
  customerMobile: text("customer_mobile"),
  // Amount the courier is to collect from the customer on delivery; null = not a COD shipment.
  codAmount: numeric("cod_amount", { precision: 14, scale: 2 }),
  codCollected: boolean("cod_collected").notNull().default(false),
  status: shipmentStatusEnum("status").notNull().default("booked"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const shipmentsRelations = relations(shipments, ({ one }) => ({
  customer: one(customers, { fields: [shipments.customerId], references: [customers.id] }),
  branch: one(branches, { fields: [shipments.branchId], references: [branches.id] }),
  invoice: one(salesInvoices, { fields: [shipments.invoiceId], references: [salesInvoices.id] }),
}));
