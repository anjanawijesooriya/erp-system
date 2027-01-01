import { listSalesInvoices, listCostingProjects } from "@erp/core/sales";
import { listWarehouses } from "@erp/core/inventory";
import { hasFeature } from "@erp/core/plans";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { getBranchOptions } from "@/lib/branch-options";
import { getCustomerOptions } from "@/lib/party-options";
import { getVariantOptions } from "@/lib/product-options";
import { ReceiptIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { SalesInvoicesClient } from "./invoice-client";

export default async function SalesInvoicesPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const projectsEnabled = await hasFeature(tenantId, "project_costing");
  const [invoices, branches, customers, variants, warehouses, canCreate, projects] = await Promise.all([
    listSalesInvoices(tenantId, branchId),
    getBranchOptions(tenantId, branchIds),
    getCustomerOptions(tenantId),
    getVariantOptions(tenantId),
    listWarehouses(tenantId),
    can(userId, PERMISSIONS.SALES_INVOICE_CREATE),
    projectsEnabled ? listCostingProjects(tenantId) : Promise.resolve([]),
  ]);

  const ready = branches.length > 0 && customers.length > 0 && variants.length > 0;

  return (
    <main className="mx-auto max-w-5xl p-8 print:max-w-none">
      <ReportPrintHeader title="Invoice Detail Report" />
      <div className="print:hidden">
        <PageHeader title="Sales invoices" description="Bills sent to customers." icon={<ReceiptIcon className="h-5 w-5" />} />
        {canCreate && !ready && <p className="mb-6 text-sm text-slate-500">Add a customer and a product before invoicing.</p>}
      </div>

      {invoices.length > 0 && (
        <ReportExportBar
          filename="invoice-detail-report"
          headers={["Invoice", "Customer", "Date", "Total", "Status"]}
          rows={invoices.map((i) => [i.docNumber, i.customer?.name ?? "", i.invoiceDate, Number(i.totalAmount), i.status])}
        />
      )}

      <SalesInvoicesClient
        invoices={invoices}
        branches={branches}
        customers={customers}
        variants={variants}
        warehouses={warehouses.map((w) => ({ id: w.id, name: w.name }))}
        projects={projects.map((p) => ({ id: p.id, name: p.name }))}
        canCreate={canCreate && ready}
      />
      <ReportPrintFooter />
    </main>
  );
}
