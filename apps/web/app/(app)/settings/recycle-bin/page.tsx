import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";
import { listDeletedRecords } from "@erp/core/recycle-bin";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { PackageIcon } from "@/components/icons";
import { RecycleBinClient } from "./recycle-bin-client";

export default async function RecycleBinPage() {
  const { tenantId, userId } = await requireSession();
  const canManage = await can(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE);
  const [items, tenant] = canManage
    ? await Promise.all([listDeletedRecords(tenantId), db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) })])
    : [[], undefined];

  return (
    <main className="mx-auto max-w-3xl p-8">
      <PageHeader
        title="Recycle bin"
        description="Customers, suppliers, and products that were deleted — restore any of them, or empty the bin permanently. Deleted records auto-purge after 30 days."
        icon={<PackageIcon className="h-5 w-5" />}
      />

      {!canManage ? (
        <p className="text-sm text-slate-500">You don&apos;t have permission to view this.</p>
      ) : (
        <RecycleBinClient
          items={items.map((i) => ({ ...i, deletedAt: i.deletedAt.toISOString(), expiresAt: i.expiresAt.toISOString() }))}
          recycleBinEnabled={tenant?.recycleBinEnabled ?? true}
        />
      )}
    </main>
  );
}
