import { listSupplierInvoices, listUninvoicedGrns, listPayablesAging } from "@erp/core/purchasing";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { ModuleGate } from "@/components/module-gate";
import { getBranchOptions } from "@/lib/branch-options";
import { getSupplierOptions } from "@/lib/party-options";
import { getVariantOptions } from "@/lib/product-options";
import { ReceiptIcon } from "@/components/icons";
import { SupplierInvoicesClient } from "./invoice-client";

export default async function SupplierInvoicesPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const [invoices, branches, suppliers, variants, grns, aging, canCreate, canCancel, canPay] = await Promise.all([
    listSupplierInvoices(tenantId, branchId),
    getBranchOptions(tenantId, branchIds),
    getSupplierOptions(tenantId),
    getVariantOptions(tenantId),
    listUninvoicedGrns(tenantId, branchId),
    listPayablesAging(tenantId, branchId),
    can(userId, PERMISSIONS.SUPPLIER_INVOICE_CREATE),
    can(userId, PERMISSIONS.SUPPLIER_INVOICE_CANCEL),
    can(userId, PERMISSIONS.SUPPLIER_PAYMENT_CREATE),
  ]);

  const daysPastDueByInvoice = new Map(aging.map((a) => [a.invoiceId, a.daysPastDue]));
  const amountDueByInvoice = new Map(aging.map((a) => [a.invoiceId, a.amountDue]));
  const invoiceRows = invoices.map((i) => ({
    ...i,
    daysPastDue: daysPastDueByInvoice.get(i.id) ?? null,
    amountDue: amountDueByInvoice.get(i.id) ?? (i.status === "paid" ? "0" : i.totalAmount),
  }));

  const ready = branches.length > 0 && suppliers.length > 0 && variants.length > 0;

  return (
    <ModuleGate tenantId={tenantId} moduleKey="purchasing">
    <main className="mx-auto max-w-6xl p-8">
      <PageHeader
        title="Supplier invoices"
        description="Bills owed to suppliers, optionally linked to a GRN."
        icon={<ReceiptIcon className="h-5 w-5" />}
      />

      {canCreate && !ready && (
        <p className="mb-6 text-sm text-slate-500">
          Add a supplier and a product before recording an invoice.
        </p>
      )}

      <SupplierInvoicesClient
        invoices={invoiceRows}
        branches={branches}
        suppliers={suppliers}
        variants={variants}
        grns={grns}
        canCreate={canCreate && ready}
        canCancel={canCancel}
        canPay={canPay}
      />
    </main>
    </ModuleGate>
  );
}
