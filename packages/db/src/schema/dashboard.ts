import { boolean, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";
import { users } from "./users";

/**
 * Per-user dashboard customization (Tier1 #5) — which widgets show and in
 * what order. The widget registry itself (key → label/renderer) lives in
 * packages/core/src/dashboard; this table only stores one row per
 * (tenant, user, widgetKey) that overrides the registry's default
 * (visible, in registry order). A missing row means "default".
 */
export const dashboardWidgetPreferences = pgTable(
  "dashboard_widget_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    widgetKey: text("widget_key").notNull(),
    visible: boolean("visible").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("dashboard_widget_prefs_unique_idx").on(table.tenantId, table.userId, table.widgetKey)],
);

/**
 * Per-user dismissals for the notification bell's live feed (low stock,
 * overdue receivables, etc — computed on read, not stored as events; see
 * packages/core/src/dashboard/notifications.ts). `dismissKey` identifies
 * one feed item (e.g. "low_stock:<variantId>"); dismissing it hides that
 * item for this user until the underlying condition changes and produces
 * a new key (e.g. the next overdue invoice).
 */
export const notificationDismissals = pgTable(
  "notification_dismissals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    dismissKey: text("dismiss_key").notNull(),
    dismissedAt: timestamp("dismissed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("notification_dismissals_unique_idx").on(table.tenantId, table.userId, table.dismissKey)],
);
