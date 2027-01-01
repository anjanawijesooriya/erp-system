import { listCourierIntegrations, COURIER_PROVIDER_LABELS } from "@erp/core/sales";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { TruckIcon } from "@/components/icons";
import { CourierIntegrationCard } from "./courier-integration-card";

export default async function CourierIntegrationsPage() {
  const { tenantId, userId } = await requireSession();
  const [integrations, canManage, enabled] = await Promise.all([
    listCourierIntegrations(tenantId),
    can(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE),
    hasFeature(tenantId, "courier_integrations"),
  ]);

  return (
    <main className="mx-auto max-w-3xl p-8">
      <PageHeader
        title="Courier integrations"
        description="Connect domestic courier partners for parcel pickup and cash-on-delivery tracking."
        icon={<TruckIcon className="h-5 w-5" />}
      />

      {!enabled && (
        <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          The Shipments module isn&apos;t enabled for your business yet. Turn it on from{" "}
          <a href="/settings/features" className="font-medium underline">
            Settings → Modules
          </a>{" "}
          to use these couriers on a delivery.
        </p>
      )}

      <p className="mb-6 text-sm text-slate-500">
        Fardar Express and Koombiyo Delivery have no public booking API, so enabling them here just makes them
        selectable on a shipment and keeps their account details in one place — book the parcel on the courier&apos;s
        own portal and enter the waybill/tracking number on the shipment by hand. DHL Express is different: it has a
        real, documented API, so once configured below, shipments can be booked with it directly from this system.
      </p>

      <div className="flex flex-col gap-4">
        {integrations.map((integration) => (
          <CourierIntegrationCard
            key={integration.provider}
            provider={integration.provider}
            label={COURIER_PROVIDER_LABELS[integration.provider as keyof typeof COURIER_PROVIDER_LABELS]}
            enabled={integration.enabled}
            clientId={integration.clientId}
            apiKey={integration.apiKey}
            defaultParcelWeightKg={integration.defaultParcelWeightKg}
            defaultParcelDescription={integration.defaultParcelDescription}
            accountNumber={integration.accountNumber}
            sandboxMode={integration.sandboxMode}
            shipperName={integration.shipperName}
            shipperPhone={integration.shipperPhone}
            shipperEmail={integration.shipperEmail}
            shipperAddressLine={integration.shipperAddressLine}
            shipperCity={integration.shipperCity}
            shipperPostalCode={integration.shipperPostalCode}
            shipperCountryCode={integration.shipperCountryCode}
            canManage={canManage}
          />
        ))}
      </div>
    </main>
  );
}
