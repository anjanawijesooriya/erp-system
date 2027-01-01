import Link from "next/link";
import { listPlatformAdminAuditLog } from "@erp/core/platform-admin";
import { requireAdmin } from "@/lib/require-admin";
import { InternalShell, InternalTopbar } from "@/components/internal-topbar";
import { adminLogoutAction } from "../actions";
import { AuditLogClient } from "./audit-log-client";

export default async function AdminAuditLogPage() {
  const admin = await requireAdmin();
  const entries = await listPlatformAdminAuditLog();

  const rows = entries.map((e) => ({
    id: e.id,
    createdAt: e.createdAt.toISOString(),
    action: e.action,
    adminEmail: e.adminEmail,
    tenantId: e.tenantId,
    tenantName: e.tenantName,
    tenantSlug: e.tenantSlug,
    detail: e.detail,
  }));

  return (
    <InternalShell>
      <InternalTopbar label="Platform admin" title="Nexora ERP" subtitle={`Signed in as ${admin.email}`} logoutAction={adminLogoutAction} />
      <main className="mx-auto max-w-6xl p-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Audit log</h1>
            <p className="mt-1 text-sm text-slate-500">Every platform-admin action against any tenant, newest first.</p>
          </div>
          <Link href="/admin" className="text-sm font-medium text-brand-700 hover:underline">
            ← Tenants
          </Link>
        </div>
        <AuditLogClient entries={rows} />
      </main>
    </InternalShell>
  );
}
