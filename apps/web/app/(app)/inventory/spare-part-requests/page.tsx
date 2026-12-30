import { listWarehouses } from "@erp/core/inventory";
import { listServiceJobs, listSparePartRequests } from "@erp/core/sales";
import { listTenantUsers } from "@erp/core/tenants";
import { can, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getVariantOptions } from "@/lib/product-options";
import { InventoryTabs } from "@/components/inventory-tabs";
import { CogIcon } from "@/components/icons";
import { SparePartRequestsClient } from "./spare-part-requests-client";

export default async function SparePartRequestsPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "service_jobs");

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Spare part requests"
        description="Technician stock requests for service jobs, routed through store approval before issue."
        icon={<CogIcon className="h-5 w-5" />}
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
        <SparePartRequestsBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function SparePartRequestsBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const branchIds = await getUserAccessibleBranchIds(userId);
  const [requests, jobs, warehouses, variants, staff, canRequest, canApprove] = await Promise.all([
    listSparePartRequests(tenantId, branchIds),
    listServiceJobs(tenantId),
    listWarehouses(tenantId, branchIds),
    getVariantOptions(tenantId),
    listTenantUsers(tenantId),
    can(userId, PERMISSIONS.SPARE_PART_REQUEST_MANAGE),
    can(userId, PERMISSIONS.SPARE_PART_REQUEST_APPROVE),
  ]);

  return (
    <SparePartRequestsClient
      requests={requests}
      jobs={jobs.map((j) => ({ id: j.id, label: `${j.customer?.name ?? "—"} — ${j.itemDescription}` }))}
      warehouses={warehouses}
      variants={variants}
      technicians={staff.map((s) => ({ id: s.id, label: s.name }))}
      canRequest={canRequest}
      canApprove={canApprove}
    />
  );
}
