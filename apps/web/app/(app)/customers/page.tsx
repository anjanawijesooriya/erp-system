import { listCustomersWithStats } from "@erp/core/parties";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { ImportForm } from "@/components/import-form";
import { PartyForm } from "@/components/party-form";
import { PartyStatsList } from "@/components/party-stats-list";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { UsersIcon } from "@/components/icons";
import { createCustomerAction, importCustomersAction, deleteCustomerAction } from "./actions";

export default async function CustomersPage() {
  const { tenantId, userId } = await requireSession();
  const [customers, canManage] = await Promise.all([
    listCustomersWithStats(tenantId),
    can(userId, PERMISSIONS.CUSTOMER_MANAGE),
  ]);

  return (
    <main className="mx-auto max-w-5xl p-8 print:max-w-none">
      <ReportPrintHeader title="Customer Report" />
      <div className="print:hidden">
      <PageHeader title="Customers" description="People and businesses you sell to." icon={<UsersIcon className="h-5 w-5" />} />

      {canManage && (
        <div className="mb-6 space-y-4">
          <PartyForm
            action={createCustomerAction}
            submitLabel="Add customer"
            title="New customer"
            icon={<UsersIcon className="h-4 w-4" />}
            showAdvanced
          />
          <ImportForm
            action={importCustomersAction}
            columnsHint="code, name, phone, email, address, taxId, creditLimit, creditTermDays"
          />
        </div>
      )}
      </div>

      <ReportExportBar
        filename="customer-report"
        headers={["Code", "Name", "Phone", "Total invoiced", "Outstanding balance"]}
        rows={customers.map((c) => [c.code ?? "", c.name, c.phone ?? "", c.totalSales, c.balance])}
      />

      <PartyStatsList
        parties={customers.map((c) => ({ ...c, totalValue: c.totalSales }))}
        totalLabel="customers"
        totalValueLabel="Total sales"
        emptyLabel="No customers match these filters."
        basePath="/customers"
        canManage={canManage}
        onDelete={deleteCustomerAction}
      />
      <ReportPrintFooter />
    </main>
  );
}
