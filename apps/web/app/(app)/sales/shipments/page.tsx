import { listShipments, listSalesInvoices, listCourierIntegrations, COURIER_PROVIDER_LABELS, isDhlConfigured } from "@erp/core/sales";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { getBranchOptions } from "@/lib/branch-options";
import { getCustomerOptions } from "@/lib/party-options";
import { TruckIcon } from "@/components/icons";
import { ShipmentsClient } from "./shipments-client";

export default async function ShipmentsPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "courier_integrations");

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Shipments"
        description="Sync parcel pickup and tracking with third-party courier partners."
        icon={<TruckIcon className="h-5 w-5" />}
      />

      {!enabled ? (
        <p className="text-sm text-slate-500">
          This module isn&apos;t enabled for your business. Turn it on from{" "}
          <a href="/settings/features" className="font-medium text-brand-700 hover:underline">
            Settings → Modules
          </a>
          .
        </p>
      ) : (
        <ShipmentsBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function ShipmentsBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const [shipments, customers, branches, invoices, integrations, canManage, dhlConfigured] = await Promise.all([
    listShipments(tenantId, branchId),
    getCustomerOptions(tenantId),
    getBranchOptions(tenantId, branchIds),
    listSalesInvoices(tenantId),
    listCourierIntegrations(tenantId),
    can(userId, PERMISSIONS.SHIPMENT_MANAGE),
    isDhlConfigured(tenantId),
  ]);

  const invoiceOptions = invoices
    .filter((inv) => inv.status !== "cancelled")
    .map((inv) => {
      const applied = inv.allocations.reduce((sum, a) => sum + Number(a.amountApplied), 0);
      const balance = Number(inv.totalAmount) - applied;
      return { id: inv.id, docNumber: inv.docNumber, customerId: inv.customerId, balance };
    });

  const enabledProviders = integrations
    .filter((i) => i.enabled)
    .map((i) => ({ value: i.provider, label: COURIER_PROVIDER_LABELS[i.provider as keyof typeof COURIER_PROVIDER_LABELS] }));

  return (
    <ShipmentsClient
      shipments={shipments}
      customers={customers}
      branches={branches}
      invoices={invoiceOptions}
      enabledProviders={enabledProviders}
      dhlConfigured={dhlConfigured}
      canManage={canManage}
    />
  );
}
