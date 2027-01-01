import { relations, sql } from "drizzle-orm";
import { jsonb, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { branches, tenants } from "./tenants";
import { users } from "./users";

// --- Cash register (till) sessions -------------------------------------------------------

export const cashRegisterStatusEnum = pgEnum("cash_register_status", ["open", "closed"]);

/**
 * One cash-drawer session per branch at a time — enforced both by the
 * application-level check inside a transaction in
 * packages/core/src/pos/cash-register.ts and by the partial unique index
 * below, which closes the race two near-simultaneous opens could otherwise
 * slip through. The POS terminal refuses to sell until a branch has an open
 * session; closing one records what was actually counted against what cash
 * sales since opening say *should* be in the drawer, surfacing the variance
 * rather than silently accepting whatever was counted.
 */
export const cashRegisterSessions = pgTable(
  "cash_register_sessions",
  {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  branchId: uuid("branch_id")
    .notNull()
    .references(() => branches.id, { onDelete: "restrict" }),
  status: cashRegisterStatusEnum("status").notNull().default("open"),
  openingBalance: numeric("opening_balance", { precision: 14, scale: 2 }).notNull(),
  openingNote: text("opening_note"),
  openedByUserId: uuid("opened_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
  // Cash sales recorded between openedAt and closedAt, added to
  // openingBalance — what the drawer should hold, snapshotted at close time.
  expectedClosingBalance: numeric("expected_closing_balance", { precision: 14, scale: 2 }),
  closingCountedBalance: numeric("closing_counted_balance", { precision: 14, scale: 2 }),
  // closingCountedBalance - expectedClosingBalance; positive = over, negative = short.
  variance: numeric("variance", { precision: 14, scale: 2 }),
  closingNote: text("closing_note"),
  closedByUserId: uuid("closed_by_user_id").references(() => users.id, { onDelete: "set null" }),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("cash_register_sessions_one_open_per_branch_idx")
      .on(table.branchId)
      .where(sql`${table.status} = 'open'`),
  ],
);

export const cashRegisterSessionsRelations = relations(cashRegisterSessions, ({ one }) => ({
  branch: one(branches, { fields: [cashRegisterSessions.branchId], references: [branches.id] }),
  openedBy: one(users, { fields: [cashRegisterSessions.openedByUserId], references: [users.id] }),
  closedBy: one(users, { fields: [cashRegisterSessions.closedByUserId], references: [users.id] }),
}));

// --- Held POS sales -----------------------------------------------------------------

/**
 * A cart parked mid-sale ("hold sale" at the POS terminal) so the cashier
 * can serve another customer and resume it later — persisted server-side
 * so it survives a refresh, tab close, or browser crash, unlike the
 * terminal's own in-memory state. `cart` is the raw line-item snapshot
 * (productVariantId, name, sku, quantity, unitPrice, discountPercent);
 * it's read back as-is, never re-priced, since prices can move between
 * hold and resume. Deleted outright on resume or discard — this is a
 * parking lot, not an audit trail.
 */
export const posHeldSales = pgTable("pos_held_sales", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  branchId: uuid("branch_id")
    .notNull()
    .references(() => branches.id, { onDelete: "cascade" }),
  heldByUserId: uuid("held_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id"),
  method: text("method").notNull(),
  tendered: text("tendered"),
  overallDiscountPercent: numeric("overall_discount_percent", { precision: 5, scale: 2 }).notNull().default("0"),
  cart: jsonb("cart").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const posHeldSalesRelations = relations(posHeldSales, ({ one }) => ({
  branch: one(branches, { fields: [posHeldSales.branchId], references: [branches.id] }),
  heldBy: one(users, { fields: [posHeldSales.heldByUserId], references: [users.id] }),
}));
