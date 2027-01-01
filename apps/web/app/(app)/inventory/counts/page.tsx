import { listStockCounts, listWarehouses, listStockOnHand } from "@erp/core/inventory";
import { can, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { ModuleGate } from "@/components/module-gate";
import { getVariantOptions } from "@/lib/product-options";
import { ClipboardIcon } from "@/components/icons";
import { InventoryTabs } from "@/components/inventory-tabs";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { StockCountsClient } from "./count-client";

export default async function StockCountsPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const [counts, warehouses, variants, stock, canManage] = await Promise.all([
    listStockCounts(tenantId, branchIds),
    listWarehouses(tenantId, branchIds),
    getVariantOptions(tenantId),
    listStockOnHand(tenantId, undefined, branchIds),
    can(userId, PERMISSIONS.STOCK_COUNT_MANAGE),
  ]);

  const stockRows = stock.map((s) => ({ warehouseId: s.warehouseId, productVariantId: s.productVariantId, quantity: Number(s.quantity) }));

  return (
    <ModuleGate tenantId={tenantId} moduleKey="inventory">
    <main className="mx-auto max-w-4xl p-8 print:max-w-none">
      <ReportPrintHeader title="Stock Variance Report" />
      <div className="print:hidden">
        <PageHeader title="Stock counts" description="Reconcile physical stock against the system." icon={<ClipboardIcon className="h-5 w-5" />} />
        <InventoryTabs />

        {canManage && (warehouses.length === 0 || variants.length === 0) && (
          <p className="mb-6 text-sm text-slate-500">
            Add at least one warehouse and one product before submitting a stock count.
          </p>
        )}
      </div>

      {counts.length > 0 && (
        <ReportExportBar
          filename="stock-variance-report"
          headers={["Ref", "Date", "Warehouse", "Status", "Variance (qty)"]}
          rows={counts.map((c) => [
            c.id.slice(0, 8),
            c.createdAt instanceof Date ? c.createdAt.toISOString().slice(0, 10) : String(c.createdAt).slice(0, 10),
            c.warehouse.name,
            c.status,
            c.lines.reduce((sum, l) => sum + (Number(l.countedQuantity) - Number(l.systemQuantity)), 0),
          ])}
        />
      )}

      <StockCountsClient
        counts={counts}
        warehouses={warehouses}
        variants={variants}
        stock={stockRows}
        canCreate={canManage && warehouses.length > 0 && variants.length > 0}
        canApprove={canManage}
        currentUserId={userId}
      />
      <ReportPrintFooter />
    </main>
    </ModuleGate>
  );
}
