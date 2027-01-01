import { listSupplierMaterialIssues, listWarehouses } from "@erp/core/inventory";
import { can, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getSupplierOptions } from "@/lib/party-options";
import { getVariantOptions } from "@/lib/product-options";
import { InventoryTabs } from "@/components/inventory-tabs";
import { PackageIcon } from "@/components/icons";
import { SupplierMaterialIssuesClient } from "./supplier-material-issues-client";

export default async function SupplierMaterialIssuesPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "subcontracting");

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Supplier material issues"
        description="Raw materials sent to a processor/supplier for subcontracted work."
        icon={<PackageIcon className="h-5 w-5" />}
      />
      <InventoryTabs />

      {!enabled ? (
        <p className="text-sm text-slate-500">
          This module isn&apos;t enabled for your business. Turn it on from{" "}
          <a href="/settings/features" className="font-medium text-brand-700 hover:underline">
            Settings → Modules
          </a>
          .
        </p>
      ) : (
        <SupplierMaterialIssuesBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function SupplierMaterialIssuesBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const branchIds = await getUserAccessibleBranchIds(userId);
  const [issues, warehouses, suppliers, variants, canManage] = await Promise.all([
    listSupplierMaterialIssues(tenantId, branchIds),
    listWarehouses(tenantId, branchIds),
    getSupplierOptions(tenantId),
    getVariantOptions(tenantId),
    can(userId, PERMISSIONS.SUPPLIER_MATERIAL_ISSUE_MANAGE),
  ]);

  return (
    <SupplierMaterialIssuesClient
      issues={issues}
      warehouses={warehouses}
      suppliers={suppliers}
      variants={variants}
      canManage={canManage}
    />
  );
}
