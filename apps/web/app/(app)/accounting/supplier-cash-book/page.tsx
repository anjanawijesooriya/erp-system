import { getSupplierCashBook, listCashBookSuppliers } from "@erp/core/accounting";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card, EmptyState, StatTile } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { ModuleGate } from "@/components/module-gate";
import { AccessRestricted } from "@/components/access-restricted";
import { WalletIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";

export default async function SupplierCashBookPage({
  searchParams,
}: {
  searchParams: Promise<{ supplier?: string }>;
}) {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.REPORTS_FINANCIAL_VIEW))) return <AccessRestricted />;
  const { supplier } = await searchParams;
  const branchId = await getActiveBranchFilter(tenantId);

  const [entries, suppliers] = await Promise.all([
    getSupplierCashBook(tenantId, supplier || undefined, branchId),
    listCashBookSuppliers(tenantId),
  ]);

  const total = entries.reduce((sum, e) => sum + e.amount, 0);

  return (
    <ModuleGate tenantId={tenantId} moduleKey="accounting">
    <main className="mx-auto max-w-5xl p-8 print:max-w-none">
      <ReportPrintHeader title="Supplier Cash Book" subtitle={suppliers.find((s) => s.id === supplier)?.name} />
      <div className="print:hidden">
      <PageHeader
        title="Supplier cash book"
        description="Every payment made to suppliers, in order, with a running total — who got paid, how much, and when."
        icon={<WalletIcon className="h-5 w-5" />}
      />

      <form method="get" className="mb-4 flex items-center gap-2">
        <label className="text-sm font-medium text-slate-600" htmlFor="supplier">
          Supplier
        </label>
        <select id="supplier" name="supplier" defaultValue={supplier ?? ""} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30">
          <option value="">All suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          View
        </button>
      </form>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 print:hidden">
        <StatTile label="Total paid" value={total.toLocaleString(undefined, { maximumFractionDigits: 0 })} tone="rose" />
        <StatTile label="Payments" value={entries.length} />
      </div>

      {entries.length === 0 ? (
        <Card>
          <EmptyState icon={<WalletIcon className="h-5 w-5" />} title="No payments recorded." description="Supplier payments will appear here once you pay an invoice." />
        </Card>
      ) : (
        <>
        <ReportExportBar
          filename="supplier-cash-book"
          headers={["Date", "Doc #", "Supplier", "Method", "Amount", "Running total"]}
          rows={entries.map((e) => [e.paymentDate, e.docNumber, e.supplierName, e.method, e.amount, e.runningTotal])}
        />
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Doc #</th>
                <th className="px-4 py-2.5">Supplier</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5 text-right">Running total</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.paymentId} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 text-slate-900">{e.paymentDate}</td>
                  <td className="px-4 py-2.5 text-slate-600">{e.docNumber}</td>
                  <td className="px-4 py-2.5 text-slate-900">{e.supplierName}</td>
                  <td className="px-4 py-2.5 capitalize text-slate-600">{e.method.replace(/_/g, " ")}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-slate-900">{e.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{e.runningTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </>
      )}
      <ReportPrintFooter />
    </main>
    </ModuleGate>
  );
}
