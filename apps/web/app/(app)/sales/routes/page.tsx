import { listDeliveryRoutes } from "@erp/core/sales";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { TruckIcon } from "@/components/icons";
import { RoutesClient } from "./routes-client";

export default async function DeliveryRoutesPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "route_distribution");

  return (
    <main className="mx-auto max-w-3xl p-8">
      <PageHeader
        title="Delivery routes"
        description="Delivery routes and driver dispatch for wholesale/distribution sales."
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
        <RoutesBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function RoutesBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const [routes, canManage] = await Promise.all([
    listDeliveryRoutes(tenantId),
    can(userId, PERMISSIONS.DELIVERY_ROUTE_MANAGE),
  ]);

  return <RoutesClient routes={routes} canManage={canManage} />;
}
