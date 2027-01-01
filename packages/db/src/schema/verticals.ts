import { relations } from "drizzle-orm";
import { boolean, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants, branches } from "./tenants";
import { customers, suppliers } from "./parties";

/**
 * Minimal modules behind the business-vertical feature flags (see
 * packages/core/src/plans/tenant-features.ts) — one per flagged category
 * besides "returnable_deposits" (packages/db/src/schema/deposits.ts), so
 * every business type gets at least one real module, not just hardware.
 */

// --- Loyalty program (pharmacy, grocery) --------------------------------

export const loyaltyEntryTypeEnum = pgEnum("loyalty_entry_type", ["earn", "redeem"]);

export const loyaltyLedgerEntries = pgTable("loyalty_ledger_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "restrict" }),
  type: loyaltyEntryTypeEnum("type").notNull(),
  points: integer("points").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loyaltyLedgerEntriesRelations = relations(loyaltyLedgerEntries, ({ one }) => ({
  customer: one(customers, { fields: [loyaltyLedgerEntries.customerId], references: [customers.id] }),
}));

// --- Appointments (textile, salons/services) ----------------------------

export const appointmentStatusEnum = pgEnum("appointment_status", ["scheduled", "completed", "cancelled"]);
export const appointmentParticipantTypeEnum = pgEnum("appointment_participant_type", ["customer", "supplier", "other"]);

export const appointments = pgTable("appointments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  participantType: appointmentParticipantTypeEnum("participant_type").notNull().default("customer"),
  customerId: uuid("customer_id").references(() => customers.id, { onDelete: "restrict" }),
  supplierId: uuid("supplier_id").references(() => suppliers.id, { onDelete: "restrict" }),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  otherParticipantName: text("other_participant_name"),
  title: text("title").notNull(),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
  endAt: timestamp("end_at", { withTimezone: true }).notNull(),
  location: text("location"),
  isRecurring: boolean("is_recurring").notNull().default(false),
  status: appointmentStatusEnum("status").notNull().default("scheduled"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  customer: one(customers, { fields: [appointments.customerId], references: [customers.id] }),
  supplier: one(suppliers, { fields: [appointments.supplierId], references: [suppliers.id] }),
  branch: one(branches, { fields: [appointments.branchId], references: [branches.id] }),
}));

// --- Route distribution (wholesale) -------------------------------------

export const deliveryRoutes = pgTable("delivery_routes", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  driverName: text("driver_name"),
  area: text("area"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
