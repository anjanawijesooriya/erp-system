import { listStockOnHand, listLowStock, listWarehouses } from "@erp/core/inventory";
import { getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader, Card } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { ModuleGate } from "@/components/module-gate";
import { PackageIcon, AlertTriangleIcon } from "@/components/icons";
import { InventoryTabs } from "@/components/inventory-tabs";
import { formatQty } from "@erp/ui/format";
import { InventoryClient } from "./inventory-client";

export default async function InventoryPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const [stock, lowStock, warehouses] = await Promise.all([
    listStockOnHand(tenantId, undefined, branchIds),
    listLowStock(tenantId, branchIds),
    listWarehouses(tenantId, branchIds),
  ]);

  const lowStockKeys = new Set(lowStock.map((item) => `${item.warehouseId}:${item.productVariantId}`));

  return (
    <ModuleGate tenantId={tenantId} moduleKey="inventory">
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader title="Stock report" description="Current stock levels and valuation across all warehouses." icon={<PackageIcon className="h-5 w-5" />} />
      <InventoryTabs />

      {lowStock.length > 0 && (
        <Card className="mb-6 border-warning-100 bg-warning-50 p-4">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-warning-700">
            <AlertTriangleIcon className="h-4 w-4" />
            Low stock
          </h2>
          <ul className="space-y-1 text-sm text-warning-700">
            {lowStock.map((item) => (
              <li key={`${item.warehouseId}-${item.productVariantId}`}>
                {item.sku} — {item.productName} at {item.warehouseName}: {formatQty(item.onHand)} on hand
                (reorder at {formatQty(item.reorderLevel)}, suggest ordering {formatQty(item.reorderQty)})
              </li>
            ))}
          </ul>
        </Card>
      )}

      <InventoryClient stock={stock} warehouses={warehouses} lowStockKeys={lowStockKeys} />
    </main>
    </ModuleGate>
  );
}
