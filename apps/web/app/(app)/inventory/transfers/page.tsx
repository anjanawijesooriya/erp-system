import { listTransfers, listWarehouses, listStockOnHand } from "@erp/core/inventory";
import { can, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { ModuleGate } from "@/components/module-gate";
import { getVariantOptions } from "@/lib/product-options";
import { SwapIcon } from "@/components/icons";
import { InventoryTabs } from "@/components/inventory-tabs";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { TransfersClient } from "./transfer-client";

export default async function TransfersPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const [transfers, warehouses, variants, stock, canTransfer] = await Promise.all([
    listTransfers(tenantId, branchIds),
    listWarehouses(tenantId, branchIds),
    getVariantOptions(tenantId),
    listStockOnHand(tenantId, undefined, branchIds),
    can(userId, PERMISSIONS.STOCK_TRANSFER),
  ]);

  const stockRows = stock.map((s) => ({ warehouseId: s.warehouseId, productVariantId: s.productVariantId, quantity: Number(s.quantity) }));

  return (
    <ModuleGate tenantId={tenantId} moduleKey="inventory">
    <main className="mx-auto max-w-4xl p-8 print:max-w-none">
      <ReportPrintHeader title="Warehouse Transfer Report" />
      <div className="print:hidden">
        <PageHeader title="Stock transfers" description="Move stock between warehouses." icon={<SwapIcon className="h-5 w-5" />} />
        <InventoryTabs />

        {canTransfer && (warehouses.length < 2 || variants.length === 0) && (
          <p className="mb-6 text-sm text-slate-500">
            Add at least two warehouses and one product before creating a transfer.
          </p>
        )}
      </div>

      {transfers.length > 0 && (
        <ReportExportBar
          filename="warehouse-transfer-report"
          headers={["Ref", "Date", "From", "To", "Status", "Total qty"]}
          rows={transfers.map((t) => [
            t.id.slice(0, 8),
            t.createdAt instanceof Date ? t.createdAt.toISOString().slice(0, 10) : String(t.createdAt).slice(0, 10),
            t.fromWarehouse.name,
            t.toWarehouse.name,
            t.status,
            t.lines.reduce((sum, l) => sum + Number(l.quantity), 0),
          ])}
        />
      )}

      <TransfersClient
        transfers={transfers}
        warehouses={warehouses}
        variants={variants}
        stock={stockRows}
        canCreate={canTransfer && warehouses.length >= 2 && variants.length > 0}
      />
      <ReportPrintFooter />
    </main>
    </ModuleGate>
  );
}
