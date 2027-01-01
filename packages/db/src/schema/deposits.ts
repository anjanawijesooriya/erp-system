import { relations } from "drizzle-orm";
import { numeric, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants, branches } from "./tenants";
import { customers } from "./parties";

/**
 * Minimal first module gated behind the "returnable_deposits" tenant
 * feature flag (see packages/core/src/plans/tenant-features.ts) — tracks a
 * security deposit held against a returnable item (e.g. a gas cylinder,
 * crate, or bottle) issued to a customer.
 */
export const returnableDepositStatusEnum = pgEnum("returnable_deposit_status", [
  "active",
  "returned",
]);

export const returnableDeposits = pgTable("returnable_deposits", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "restrict" }),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  itemName: text("item_name").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("1"),
  depositAmount: numeric("deposit_amount", { precision: 14, scale: 2 }).notNull(),
  status: returnableDepositStatusEnum("status").notNull().default("active"),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  returnedAt: timestamp("returned_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const returnableDepositsRelations = relations(returnableDeposits, ({ one }) => ({
  customer: one(customers, { fields: [returnableDeposits.customerId], references: [customers.id] }),
  branch: one(branches, { fields: [returnableDeposits.branchId], references: [branches.id] }),
}));
