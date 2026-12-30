import { listMaterialIssues, listWarehouses } from "@erp/core/inventory";
import { listCostingProjects } from "@erp/core/sales";
import { can, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getCustomerOptions } from "@/lib/party-options";
import { getVariantOptions } from "@/lib/product-options";
import { InventoryTabs } from "@/components/inventory-tabs";
import { PackageIcon } from "@/components/icons";
import { MaterialIssuesClient } from "./material-issues-client";

export default async function MaterialIssuesPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "project_costing");

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Material issues"
        description="Stock issued to a project or customer for later billing."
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
        <MaterialIssuesBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function MaterialIssuesBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const branchIds = await getUserAccessibleBranchIds(userId);
  const [issues, warehouses, projects, customers, variants, canManage] = await Promise.all([
    listMaterialIssues(tenantId, branchIds),
    listWarehouses(tenantId, branchIds),
    listCostingProjects(tenantId),
    getCustomerOptions(tenantId),
    getVariantOptions(tenantId),
    can(userId, PERMISSIONS.MATERIAL_ISSUE_MANAGE),
  ]);

  return (
    <MaterialIssuesClient
      issues={issues}
      warehouses={warehouses}
      projects={projects.map((p) => ({ id: p.id, label: p.name }))}
      customers={customers}
      variants={variants}
      canManage={canManage}
    />
  );
}
