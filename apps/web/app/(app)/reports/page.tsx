import {
  getDeadStock,
  getMarginByProduct,
  getSalesByDay,
  getStockValuation,
  getTopCustomers,
  getTopProducts,
} from "@erp/core/reports";
import { PageHeader, Card, EmptyState, StatTile } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { requireSession } from "@/lib/session";
import { ChartIcon, AlertTriangleIcon } from "@/components/icons";
import { SalesTrendChart } from "@/components/charts";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";

function today() {
  return new Date().toISOString().slice(0, 10);
}
function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; deadStockDays?: string }>;
}) {
  const { tenantId } = await requireSession();
  const { from = daysAgo(30), to = today(), deadStockDays = "90" } = await searchParams;
  const range = { from, to };

  const [salesByDay, topProducts, topCustomers, margin, valuation, deadStock] = await Promise.all([
    getSalesByDay(tenantId, range),
    getTopProducts(tenantId, range),
    getTopCustomers(tenantId, range),
    getMarginByProduct(tenantId, range),
    getStockValuation(tenantId),
    getDeadStock(tenantId, Number(deadStockDays)),
  ]);

  const marginByVariant = new Map(margin.map((m) => [m.productVariantId, m]));
  const totalRevenue = margin.reduce((sum, m) => sum + Number(m.revenue), 0);
  const totalCogs = margin.reduce((sum, m) => sum + Number(m.cogs), 0);
  const grossMarginPct = totalRevenue > 0 ? ((totalRevenue - totalCogs) / totalRevenue) * 100 : 0;
  const maxCustomerRevenue = Math.max(1, ...topCustomers.map((c) => Number(c.totalRevenue)));

  return (
    <main className="mx-auto max-w-6xl p-8 print:max-w-none">
      <ReportPrintHeader title="Business Reports" subtitle={`${from} to ${to}`} />
      <div className="print:hidden">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <PageHeader
          title="Business reports"
          description="Sales performance, margins and stock health over any date range."
          icon={<ChartIcon className="h-5 w-5" />}
        />
        <div className="flex flex-wrap gap-2">
          <a href="/reports/basic" className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Basic reports →
          </a>
          <a href="/reports/advanced" className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Advanced reports →
          </a>
        </div>
        <form className="flex items-center gap-2.5 text-sm">
          <input name="from" type="date" defaultValue={from} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <span className="text-slate-400">to</span>
          <input name="to" type="date" defaultValue={to} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Apply
          </button>
        </form>
      </div>
      </div>

      <section className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <h3 className="text-[15px] font-bold text-slate-900">Sales by day</h3>
          <p className="mb-2 text-xs text-slate-400">{from} – {to}</p>
          {salesByDay.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">No sales in this range.</p>
          ) : (
            <SalesTrendChart data={salesByDay.map((r) => ({ day: r.day, totalSales: Number(r.totalSales) }))} />
          )}
        </Card>

        <Card className="flex flex-col gap-3 p-5">
          <h3 className="text-[15px] font-bold text-slate-900">Top customers</h3>
          {topCustomers.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">No data.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {topCustomers.slice(0, 5).map((c) => (
                <div key={c.customerId} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-700">{c.customerName}</span>
                    <span className="font-semibold text-slate-900">{Number(c.totalRevenue).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-brand-50">
                    <div className="h-1.5 rounded-full bg-brand-700" style={{ width: `${(Number(c.totalRevenue) / maxCustomerRevenue) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label="Total revenue" value={totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })} />
        <StatTile label="Gross margin" value={`${grossMarginPct.toFixed(1)}%`} tone="accent" />
        <StatTile label="Stock valuation" value={Number(valuation.totalValue).toLocaleString(undefined, { maximumFractionDigits: 0 })} />
      </section>

      {topProducts.length > 0 && (
        <ReportExportBar
          filename="top-products"
          headers={["Product", "Units sold", "Revenue"]}
          rows={topProducts.map((r) => [r.productName, Number(r.qtySold), Number(r.totalRevenue)])}
        />
      )}
      <Card className="mb-6 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Top products by revenue</h3>
        </div>
        {topProducts.length === 0 ? (
          <EmptyState icon={<ChartIcon className="h-5 w-5" />} title="No data." description="No sales in this range." />
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5 text-right">Units sold</th>
                <th className="px-4 py-2.5 text-right">Revenue</th>
                <th className="px-4 py-2.5 text-right">Margin</th>
              </tr>
            </thead>
            <tbody>
              {topProducts.map((r) => {
                const m = marginByVariant.get(r.productVariantId);
                return (
                  <tr key={r.productVariantId} className="border-t border-slate-100">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{r.productName}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">{Number(r.qtySold).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                    <td className="px-4 py-2.5 text-right font-medium text-slate-900">{Number(r.totalRevenue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    <td className="px-4 py-2.5 text-right font-medium text-success-700">{m ? `${Number(m.marginPct).toFixed(1)}%` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      {valuation.rows.length > 0 && (
        <ReportExportBar
          filename="stock-valuation"
          headers={["Warehouse", "Product", "Qty", "Value"]}
          rows={valuation.rows.map((r) => [r.warehouseName, r.productName, Number(r.quantity), Number(r.value)])}
        />
      )}
      <Card className="mb-6 overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Stock valuation</h3>
        </div>
        {valuation.rows.length === 0 ? (
          <EmptyState icon={<ChartIcon className="h-5 w-5" />} title="No stock on hand." description="Nothing valued yet." />
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Warehouse</th>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5 text-right">Qty</th>
                <th className="px-4 py-2.5 text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              {valuation.rows.map((r) => (
                <tr key={`${r.warehouseId}-${r.productVariantId}`} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 text-slate-600">{r.warehouseName}</td>
                  <td className="px-4 py-2.5 text-slate-900">{r.productName}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{Number(r.quantity).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-slate-900">{Number(r.value).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Dead stock (no sales in {deadStockDays}+ days)</h3>
          <Badge tone="amber">{deadStock.length} item{deadStock.length === 1 ? "" : "s"}</Badge>
        </div>
        {deadStock.length === 0 ? (
          <EmptyState icon={<AlertTriangleIcon className="h-5 w-5" />} title="No dead stock." description="Everything has sold within the window." />
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5 text-right">Stock on hand</th>
                <th className="px-4 py-2.5 text-right">Tied-up value</th>
              </tr>
            </thead>
            <tbody>
              {deadStock.map((r) => (
                <tr key={`${r.warehouseId}-${r.productVariantId}`} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium text-slate-900">{r.productName}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{Number(r.quantity).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-slate-900">{Number(r.value).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <ReportPrintFooter />
    </main>
  );
}
