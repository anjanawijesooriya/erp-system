import { listBoms, listProductionOrders } from "@erp/core/manufacturing";
import { listWarehouses, listStockOnHand } from "@erp/core/inventory";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { ModuleGate } from "@/components/module-gate";
import { getBranchOptions } from "@/lib/branch-options";
import { ClipboardIcon } from "@/components/icons";
import { AccessRestricted } from "@/components/access-restricted";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { ProductionClient } from "./production-client";

export default async function ProductionPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const canManage = await can(userId, PERMISSIONS.PRODUCTION_ORDER_MANAGE);
  if (!canManage) return <AccessRestricted />;
  const branchId = await getActiveBranchFilter(tenantId);

  const [orders, branches, warehouses, boms, stock] = await Promise.all([
    listProductionOrders(tenantId, branchId),
    getBranchOptions(tenantId, branchIds),
    listWarehouses(tenantId, branchIds),
    listBoms(tenantId),
    listStockOnHand(tenantId, undefined, branchIds),
  ]);

  const bomOptions = boms.map((b) => ({ id: b.id, label: `${b.name} → ${b.outputVariant.sku}` }));
  const bomById = new Map(boms.map((b) => [b.id, b]));

  const availableFor = (warehouseId: string, productVariantId: string) =>
    stock.find((s) => s.warehouseId === warehouseId && s.productVariantId === productVariantId)?.quantity ?? "0";

  const rows = orders.map((o) => {
    const bom = bomById.get(o.bomId);
    const batches = Number(o.plannedBatches);
    const components = (bom?.lines ?? []).map((l) => ({
      componentName: l.componentVariant.name,
      componentSku: l.componentVariant.sku,
      required: Number(l.quantity) * batches,
      available: Number(availableFor(o.warehouseId, l.componentVariantId)),
    }));
    const materialCost = (bom?.lines ?? []).reduce(
      (sum, l) => sum + Number(l.quantity) * batches * Number(l.componentVariant.costPrice),
      0,
    );

    return {
      id: o.id,
      bomName: o.bom.name,
      outputSku: o.bom.outputVariant.sku,
      branchName: o.branch?.name ?? "—",
      warehouseName: o.warehouse?.name ?? "—",
      plannedBatches: o.plannedBatches,
      actualOutputQuantity: o.actualOutputQuantity,
      status: o.status,
      createdAt: o.createdAt instanceof Date ? o.createdAt.toISOString() : String(o.createdAt),
      materialCost,
      components,
    };
  });

  return (
    <ModuleGate tenantId={tenantId} moduleKey="manufacturing">
      <main className="mx-auto max-w-5xl p-8 print:max-w-none">
        <ReportPrintHeader title="Manufacturing Reports" />
        <div className="print:hidden">
          <PageHeader
            title="Production orders"
            description="Build finished goods from a BOM, consuming raw material stock."
            icon={<ClipboardIcon className="h-5 w-5" />}
          />
        </div>

        {rows.length > 0 && (
          <ReportExportBar
            filename="manufacturing-report"
            headers={["BOM", "Output SKU", "Warehouse", "Planned batches", "Actual output", "Status", "Material cost"]}
            rows={rows.map((r) => [
              r.bomName,
              r.outputSku,
              r.warehouseName,
              Number(r.plannedBatches),
              Number(r.actualOutputQuantity ?? 0),
              r.status,
              r.materialCost,
            ])}
          />
        )}

        <ProductionClient orders={rows} branches={branches} warehouses={warehouses} boms={bomOptions} canManage={canManage} />
        <ReportPrintFooter />
      </main>
    </ModuleGate>
  );
}
