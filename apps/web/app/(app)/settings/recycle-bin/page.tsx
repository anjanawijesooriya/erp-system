import { listDeletedRecords } from "@erp/core/recycle-bin";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { PackageIcon } from "@/components/icons";
import { RecycleBinClient } from "./recycle-bin-client";

export default async function RecycleBinPage() {
  const { tenantId, userId } = await requireSession();
  const canManage = await can(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE);
  const items = canManage ? await listDeletedRecords(tenantId) : [];

  return (
    <main className="mx-auto max-w-3xl p-8">
      <PageHeader
        title="Recycle bin"
        description="Customers, suppliers, and products that were deleted — restore any of them, or leave them here. Nothing is ever permanently removed."
        icon={<PackageIcon className="h-5 w-5" />}
      />

      {!canManage ? (
        <p className="text-sm text-slate-500">You don&apos;t have permission to view this.</p>
      ) : (
        <RecycleBinClient
          items={items.map((i) => ({ ...i, deletedAt: i.deletedAt.toISOString() }))}
        />
      )}
    </main>
  );
}
