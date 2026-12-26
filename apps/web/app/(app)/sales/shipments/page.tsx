import { listShipments } from "@erp/core/sales";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getCustomerOptions } from "@/lib/party-options";
import { TruckIcon } from "@/components/icons";
import { ShipmentsClient } from "./shipments-client";

export default async function ShipmentsPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "courier_integrations");

  return (
    <main className="mx-auto max-w-4xl p-8">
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
  const [shipments, customers, canManage] = await Promise.all([
    listShipments(tenantId),
    getCustomerOptions(tenantId),
    can(userId, PERMISSIONS.SHIPMENT_MANAGE),
  ]);

  return <ShipmentsClient shipments={shipments} customers={customers} canManage={canManage} />;
}
