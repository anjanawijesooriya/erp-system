import { listSalesReturns, listSalesInvoices } from "@erp/core/sales";
import { listWarehouses } from "@erp/core/inventory";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { getBranchOptions } from "@/lib/branch-options";
import { getCustomerOptions } from "@/lib/party-options";
import { getVariantOptions } from "@/lib/product-options";
import { UndoIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { SalesReturnsClient } from "./return-client";

export default async function SalesReturnsPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const [returns, branches, warehouses, customers, variants, invoices, canCreate] = await Promise.all([
    listSalesReturns(tenantId, branchId),
    getBranchOptions(tenantId, branchIds),
    listWarehouses(tenantId),
    getCustomerOptions(tenantId),
    getVariantOptions(tenantId),
    listSalesInvoices(tenantId),
    can(userId, PERMISSIONS.SALES_RETURN_CREATE),
  ]);

  const invoiceOptions = invoices.map((inv) => ({
    id: inv.id,
    docNumber: inv.docNumber,
    customerId: inv.customerId,
    lines: inv.lines.map((l) => ({ productVariantId: l.productVariantId, qty: Number(l.qty), unitPrice: Number(l.unitPrice) })),
  }));

  const ready = branches.length > 0 && warehouses.length > 0 && customers.length > 0 && variants.length > 0;

  return (
    <main className="mx-auto max-w-5xl p-8 print:max-w-none">
      <ReportPrintHeader title="Sales & Returns Report" />
      <div className="print:hidden">
        <PageHeader title="Sales returns" description="Stock customers send back (damaged, wrong item, changed mind)." icon={<UndoIcon className="h-5 w-5" />} />
        {canCreate && !ready && (
          <p className="mb-6 text-sm text-slate-500">Add a warehouse, a customer and a product before posting a return.</p>
        )}
      </div>

      {returns.length > 0 && (
        <ReportExportBar
          filename="sales-returns-report"
          headers={["Doc #", "Date", "Customer", "Reason", "Amount"]}
          rows={returns.map((r) => [
            r.docNumber,
            r.returnDate,
            r.customer.name,
            r.reason,
            r.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitPrice), 0),
          ])}
        />
      )}

      <SalesReturnsClient
        returns={returns}
        branches={branches}
        warehouses={warehouses}
        customers={customers}
        variants={variants}
        invoices={invoiceOptions}
        canCreate={canCreate && ready}
      />
      <ReportPrintFooter />
    </main>
  );
}
