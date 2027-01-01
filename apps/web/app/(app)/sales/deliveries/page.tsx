import { listDeliveries, listSalesInvoices } from "@erp/core/sales";
import { listWarehouses, listStockOnHand } from "@erp/core/inventory";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { getBranchOptions } from "@/lib/branch-options";
import { getCustomerOptions } from "@/lib/party-options";
import { getVariantOptions } from "@/lib/product-options";
import { TruckIcon } from "@/components/icons";
import { DeliveriesClient } from "./delivery-client";

export default async function DeliveriesPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const [deliveries, branches, warehouses, customers, variants, invoices, stock, canCreate] = await Promise.all([
    listDeliveries(tenantId, branchId),
    getBranchOptions(tenantId, branchIds),
    listWarehouses(tenantId),
    getCustomerOptions(tenantId),
    getVariantOptions(tenantId),
    listSalesInvoices(tenantId),
    listStockOnHand(tenantId),
    can(userId, PERMISSIONS.DELIVERY_CREATE),
  ]);

  const invoiceOptions = invoices.map((inv) => ({
    id: inv.id,
    docNumber: inv.docNumber,
    customerId: inv.customerId,
    warehouseId: inv.warehouseId,
    lines: inv.lines.map((l) => ({ productVariantId: l.productVariantId, qty: Number(l.qty) })),
  }));
  const stockRows = stock.map((s) => ({ warehouseId: s.warehouseId, productVariantId: s.productVariantId, quantity: Number(s.quantity) }));

  const ready = branches.length > 0 && warehouses.length > 0 && customers.length > 0 && variants.length > 0;

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader title="Deliveries" description="Stock physically shipped out to customers." icon={<TruckIcon className="h-5 w-5" />} />

      {canCreate && !ready && (
        <p className="mb-6 text-sm text-slate-500">Add a warehouse, a customer and a product before posting a delivery.</p>
      )}

      <DeliveriesClient
        deliveries={deliveries}
        branches={branches}
        warehouses={warehouses}
        customers={customers}
        variants={variants}
        invoices={invoiceOptions}
        stock={stockRows}
        canCreate={canCreate && ready}
      />
    </main>
  );
}
