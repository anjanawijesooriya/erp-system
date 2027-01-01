import { listBatchTrackedVariants } from "@erp/core/inventory";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { ModuleGate } from "@/components/module-gate";
import { ClipboardIcon } from "@/components/icons";
import { InventoryTabs } from "@/components/inventory-tabs";
import { BatchesClient } from "./batches-client";

export default async function BatchesPage() {
  const { tenantId } = await requireSession();
  const variants = await listBatchTrackedVariants(tenantId);

  return (
    <ModuleGate tenantId={tenantId} moduleKey="inventory">
      <main className="mx-auto max-w-4xl p-8">
        <PageHeader
          title="Batches"
          description="Quantity and expiry on hand per batch, for items that track batch numbers."
          icon={<ClipboardIcon className="h-5 w-5" />}
        />
        <InventoryTabs />

        {variants.length === 0 ? (
          <p className="text-sm text-slate-500">
            No products track batch numbers yet — enable "Track batch number &amp; expiry" on a product to see its batches here.
          </p>
        ) : (
          <BatchesClient variants={variants.map((v) => ({ id: v.id, label: `${v.name} (${v.sku})` }))} />
        )}
      </main>
    </ModuleGate>
  );
}
