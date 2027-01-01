import { eq, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { auditLogs, platformAuditLogs, platformSettings, subscriptions, tenants } from "@erp/db/schema";
import { effectiveTrialEndsAt } from "../plans";

type FkConstraintRow = { conname: string; table_name: string; schema_name: string; def: string };

const toCascadeDef = (def: string) =>
  /ON DELETE (RESTRICT|NO ACTION)\s*$/i.test(def)
    ? def.replace(/ON DELETE (RESTRICT|NO ACTION)\s*$/i, "ON DELETE CASCADE")
    : `${def} ON DELETE CASCADE`;

const TRIAL_EXTENSION_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Admin kill switch — blocks every user of this tenant from the app entirely, independent of their subscription status. Pass `reason` to show it on the tenant's lock screen. */
export async function setTenantLocked(
  tenantId: string,
  locked: boolean,
  input: { adminId: string; adminEmail: string; reason?: string },
) {
  await db
    .update(tenants)
    .set({ isActive: !locked, lockedReason: locked ? (input.reason ?? null) : null, updatedAt: new Date() })
    .where(eq(tenants.id, tenantId));

  await db.insert(auditLogs).values({
    tenantId,
    userId: null,
    action: locked ? "platform_admin.tenant.lock" : "platform_admin.tenant.unlock",
    entityType: "tenant",
    entityId: tenantId,
    after: { adminId: input.adminId, adminEmail: input.adminEmail, reason: input.reason ?? null },
  });
}

/** Extends a tenant's trial by 7 days from whichever is later: its current trial end, or now — so this never shortens a trial that already has more than 7 days left. Only meaningful while the subscription is still "trialing"; does nothing to an already-paid plan. */
export async function extendTenantTrial(tenantId: string, input: { adminId: string; adminEmail: string }) {
  const sub = await db.query.subscriptions.findFirst({ where: eq(subscriptions.tenantId, tenantId) });
  if (!sub) throw new Error("This tenant has no subscription to extend.");

  const currentEnd = effectiveTrialEndsAt(sub);
  const base = currentEnd.getTime() > Date.now() ? currentEnd.getTime() : Date.now();
  const newTrialEndsAt = new Date(base + TRIAL_EXTENSION_DAYS * DAY_MS);

  await db.update(subscriptions).set({ trialEndsAt: newTrialEndsAt, updatedAt: new Date() }).where(eq(subscriptions.tenantId, tenantId));

  await db.insert(auditLogs).values({
    tenantId,
    userId: null,
    action: "platform_admin.tenant.extend_trial",
    entityType: "tenant",
    entityId: tenantId,
    after: { adminId: input.adminId, adminEmail: input.adminEmail, newTrialEndsAt: newTrialEndsAt.toISOString() },
  });

  return newTrialEndsAt;
}

/**
 * Permanently deletes a tenant and every row scoped to it. Safe to call
 * directly — every tenant-owned table's `tenantId` column is declared
 * `onDelete: "cascade"` (see the schema files), so Postgres cascades the
 * delete across the whole schema; nothing here needs to enumerate tables.
 * Logged against a null tenantId (the tenant row itself is gone by the time
 * this insert runs) so the audit trail survives the delete it's recording.
 */
/**
 * Every other place in the schema keeps ON DELETE RESTRICT on cross-references
 * (product variants, branches, customers, suppliers, users, ledger accounts)
 * deliberately — the recycle bin's "delete permanently" and staff removal
 * both rely on that RESTRICT to block deleting something still referenced by
 * real history, rather than silently cascading it away. A whole-tenant wipe
 * is the one place that *should* cascade through all of it, so instead of
 * weakening those constraints permanently, this flips every blocking FK to
 * CASCADE, deletes the tenant, then restores each constraint's original
 * definition — all inside one transaction, so normal operation never sees
 * the relaxed constraint.
 */
export async function deleteTenant(tenantId: string, input: { adminId: string; adminEmail: string; tenantName: string; tenantSlug: string }) {
  // Logged first — audit_logs rows for this tenant cascade-delete along with
  // it, so the only durable record of the deletion is this tenant-independent
  // table, and it has to exist before the delete removes the tenant to log it against.
  await db.insert(platformAuditLogs).values({
    adminId: input.adminId,
    adminEmail: input.adminEmail,
    action: "tenant.delete",
    tenantId,
    tenantName: input.tenantName,
    tenantSlug: input.tenantSlug,
  });

  await db.transaction(async (tx) => {
    const constraints = (await tx.execute(sql`
      select c.conname as conname, t.relname as table_name, n.nspname as schema_name,
             pg_get_constraintdef(c.oid) as def
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
      where c.contype = 'f' and n.nspname = 'public' and c.confdeltype in ('r', 'a')
    `)) as unknown as FkConstraintRow[];

    for (const row of constraints) {
      await tx.execute(
        sql.raw(
          `alter table "${row.schema_name}"."${row.table_name}" drop constraint "${row.conname}", add constraint "${row.conname}" ${toCascadeDef(row.def)}`,
        ),
      );
    }

    await tx.delete(tenants).where(eq(tenants.id, tenantId));

    for (const row of constraints) {
      await tx.execute(
        sql.raw(
          `alter table "${row.schema_name}"."${row.table_name}" drop constraint "${row.conname}", add constraint "${row.conname}" ${row.def}`,
        ),
      );
    }
  });
}

/** Schedules or clears a maintenance window for one tenant — while on, every user of that tenant sees a maintenance screen with `message` instead of the app. `until` is shown as an ETA only; it isn't enforced automatically. */
export async function setTenantMaintenance(
  tenantId: string,
  input: { enabled: boolean; message?: string; until?: Date | null; adminId: string; adminEmail: string },
) {
  await db
    .update(tenants)
    .set({
      maintenanceMode: input.enabled,
      maintenanceMessage: input.enabled ? (input.message ?? null) : null,
      maintenanceUntil: input.enabled ? (input.until ?? null) : null,
      updatedAt: new Date(),
    })
    .where(eq(tenants.id, tenantId));

  await db.insert(auditLogs).values({
    tenantId,
    userId: null,
    action: input.enabled ? "platform_admin.tenant.maintenance_start" : "platform_admin.tenant.maintenance_end",
    entityType: "tenant",
    entityId: tenantId,
    after: { adminId: input.adminId, adminEmail: input.adminEmail, message: input.message ?? null, until: input.until?.toISOString() ?? null },
  });
}

export async function getPlatformSettings() {
  const row = await db.query.platformSettings.findFirst({ where: eq(platformSettings.id, "default") });
  return (
    row ?? {
      id: "default",
      maintenanceMode: false,
      maintenanceMessage: null,
      maintenanceUntil: null,
      updatedAt: new Date(),
    }
  );
}

/** Same as setTenantMaintenance but platform-wide — every tenant on the system sees the maintenance screen while this is on. */
export async function setPlatformMaintenance(input: {
  enabled: boolean;
  message?: string;
  until?: Date | null;
  adminId: string;
  adminEmail: string;
}) {
  await db
    .insert(platformSettings)
    .values({
      id: "default",
      maintenanceMode: input.enabled,
      maintenanceMessage: input.enabled ? (input.message ?? null) : null,
      maintenanceUntil: input.enabled ? (input.until ?? null) : null,
    })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: {
        maintenanceMode: input.enabled,
        maintenanceMessage: input.enabled ? (input.message ?? null) : null,
        maintenanceUntil: input.enabled ? (input.until ?? null) : null,
        updatedAt: new Date(),
      },
    });

  await db.insert(platformAuditLogs).values({
    adminId: input.adminId,
    adminEmail: input.adminEmail,
    action: input.enabled ? "platform.maintenance_start" : "platform.maintenance_end",
    detail: { message: input.message ?? null, until: input.until?.toISOString() ?? null },
  });
}
