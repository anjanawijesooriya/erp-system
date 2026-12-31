import { getItemSalesForDay } from "@erp/core/reports";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card, EmptyState, StatTile } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { AccessRestricted } from "@/components/access-restricted";
import { ChartIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default async function DailyItemSalesPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.REPORTS_VIEW))) return <AccessRestricted />;
  const { date = today() } = await searchParams;

  const rows = await getItemSalesForDay(tenantId, date);

  const totalUnits = rows.reduce((sum, r) => sum + Number(r.qtySold), 0);
  const totalRevenue = rows.reduce((sum, r) => sum + Number(r.totalRevenue), 0);
  const topProduct = rows[0]?.productName ?? "—";

  return (
    <main className="mx-auto max-w-5xl p-8 print:max-w-none">
      <ReportPrintHeader title="Daily Item-Wise Sales" subtitle={date} />
      <div className="print:hidden">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <PageHeader
          title="Daily item-wise sales"
          description="Every product sold on a given day, with quantity and revenue."
          icon={<ChartIcon className="h-5 w-5" />}
        />
        <form className="flex items-center gap-2 text-sm">
          <input name="date" type="date" defaultValue={date} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            View
          </button>
        </form>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatTile label="Distinct products sold" value={rows.length} />
        <StatTile label="Total units sold" value={totalUnits.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
        <StatTile label="Total revenue" value={totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })} tone="accent" />
        <StatTile label="Top product" value={topProduct} />
      </div>
      </div>

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={<ChartIcon className="h-5 w-5" />} title="No sales on this day." description="Pick another date to see what sold." />
        </Card>
      ) : (
        <>
        <ReportExportBar
          filename={`daily-item-sales-${date}`}
          headers={["SKU", "Product", "Qty sold", "Avg rate", "Total amount", "Invoices"]}
          rows={rows.map((r) => [r.sku, r.productName, r.qtySold, r.avgRate.toFixed(2), r.totalRevenue, r.invoiceCount])}
        />
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">SKU</th>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5 text-right">Qty sold</th>
                <th className="px-4 py-2.5 text-right">Avg rate</th>
                <th className="px-4 py-2.5 text-right">Total amount</th>
                <th className="px-4 py-2.5 text-right">Invoices</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.productVariantId} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 text-slate-600">{r.sku}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{r.productName}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{Number(r.qtySold).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{r.avgRate.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-slate-900">{Number(r.totalRevenue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{r.invoiceCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </>
      )}
      <ReportPrintFooter />
    </main>
  );
}
