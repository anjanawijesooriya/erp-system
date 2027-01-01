import { boolean, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Platform operators (not tenant users) — the build plan's "super-admin
 * panel: tenants, plans, usage, support impersonation with audit log".
 * Deliberately NOT a row in `users`, which always requires a `tenantId`;
 * a platform admin isn't scoped to any one tenant. Authenticated via a
 * separate signed-cookie session, not NextAuth — see
 * apps/web/lib/admin-session.ts.
 */
export const platformAdmins = pgTable("platform_admins", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Singleton row (fixed id "default") holding whether the whole platform is
 * under maintenance right now — every tenant sees `maintenanceMessage` and
 * gets locked out while it's on, same mechanism as a per-tenant maintenance
 * window (tenants.maintenanceMode) but platform-wide. `maintenanceUntil` is
 * just an informational ETA shown to tenants, not enforced — the admin
 * turning it back off is what actually ends it.
 */
export const platformSettings = pgTable("platform_settings", {
  id: text("id").primaryKey().default("default"),
  maintenanceMode: boolean("maintenance_mode").notNull().default(false),
  maintenanceMessage: text("maintenance_message"),
  maintenanceUntil: timestamp("maintenance_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Audit trail for platform-admin actions that aren't scoped to a live
 * tenant row — plain `tenantId`/`tenantName` snapshot instead of a FK, on
 * purpose: `audit_logs.tenantId` cascades when a tenant is deleted, which
 * would erase the very record of that deletion. Everything else
 * (lock/unlock, per-tenant maintenance, impersonation) still logs into the
 * regular `audit_logs` since those never delete the tenant.
 */
export const platformAuditLogs = pgTable("platform_audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  adminId: uuid("admin_id").notNull(),
  adminEmail: text("admin_email").notNull(),
  action: text("action").notNull(), // e.g. "tenant.delete", "platform.maintenance_start"
  tenantId: uuid("tenant_id"), // snapshot only, no FK — the tenant row may already be gone
  tenantName: text("tenant_name"),
  tenantSlug: text("tenant_slug"),
  detail: jsonb("detail"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
