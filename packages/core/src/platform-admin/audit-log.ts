import { desc, eq, like } from "drizzle-orm";
import { db } from "@erp/db";
import { auditLogs, platformAuditLogs, tenants } from "@erp/db/schema";

export interface AdminAuditEntry {
  id: string;
  createdAt: Date;
  action: string;
  adminEmail: string | null;
  tenantId: string | null;
  tenantName: string | null;
  tenantSlug: string | null;
  detail: unknown;
}

/**
 * Unifies the two places a platform-admin action gets logged: `audit_logs`
 * (lock/unlock, maintenance, view, impersonation — anything scoped to a
 * tenant that still exists) and `platform_audit_logs` (tenant deletion and
 * platform-wide maintenance — kept outside `audit_logs` specifically so a
 * tenant delete doesn't cascade away the record of itself; see the schema
 * comment in platform-admin.ts). Scoped to `platform_admin.*` / platform-wide
 * actions only, not every tenant business event `audit_logs` also holds.
 */
export async function listPlatformAdminAuditLog(limit = 200): Promise<AdminAuditEntry[]> {
  const [tenantScoped, platformScoped] = await Promise.all([
    db
      .select({
        id: auditLogs.id,
        createdAt: auditLogs.createdAt,
        action: auditLogs.action,
        after: auditLogs.after,
        tenantId: auditLogs.tenantId,
        tenantName: tenants.name,
        tenantSlug: tenants.slug,
      })
      .from(auditLogs)
      .leftJoin(tenants, eq(tenants.id, auditLogs.tenantId))
      .where(like(auditLogs.action, "platform_admin.%"))
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit),
    db
      .select({
        id: platformAuditLogs.id,
        createdAt: platformAuditLogs.createdAt,
        action: platformAuditLogs.action,
        adminEmail: platformAuditLogs.adminEmail,
        tenantId: platformAuditLogs.tenantId,
        tenantName: platformAuditLogs.tenantName,
        tenantSlug: platformAuditLogs.tenantSlug,
        detail: platformAuditLogs.detail,
      })
      .from(platformAuditLogs)
      .orderBy(desc(platformAuditLogs.createdAt))
      .limit(limit),
  ]);

  const merged: AdminAuditEntry[] = [
    ...tenantScoped.map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      action: r.action,
      adminEmail: (r.after as { adminEmail?: string } | null)?.adminEmail ?? null,
      tenantId: r.tenantId,
      tenantName: r.tenantName,
      tenantSlug: r.tenantSlug,
      detail: r.after,
    })),
    ...platformScoped.map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      action: r.action,
      adminEmail: r.adminEmail,
      tenantId: r.tenantId,
      tenantName: r.tenantName,
      tenantSlug: r.tenantSlug,
      detail: r.detail,
    })),
  ];

  merged.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return merged.slice(0, limit);
}
