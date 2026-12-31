import { getStockCard } from "@erp/core/reports";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card, EmptyState, StatTile } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { AccessRestricted } from "@/components/access-restricted";
import { getVariantOptions } from "@/lib/product-options";
import { ChartIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";

export default async function StockCardPage({
  searchParams,
}: {
  searchParams: Promise<{ variantId?: string }>;
}) {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.REPORTS_VIEW))) return <AccessRestricted />;
  const { variantId } = await searchParams;

  const variants = await getVariantOptions(tenantId);
  const selected = variantId || variants[0]?.id;
  const entries = selected ? await getStockCard(tenantId, selected) : [];

  const selectedLabel = variants.find((v) => v.id === selected)?.label;

  return (
    <main className="mx-auto max-w-5xl p-8 print:max-w-none">
      <ReportPrintHeader title="Stock Card" subtitle={selectedLabel} />
      <div className="print:hidden">
      <PageHeader
        title="Stock card"
        description="Every stock movement for one item, in order, with a running balance."
        icon={<ChartIcon className="h-5 w-5" />}
      />

      <form method="get" className="mb-4 flex items-center gap-2">
        <label className="text-sm font-medium text-slate-600" htmlFor="variantId">
          Product
        </label>
        <select
          id="variantId"
          name="variantId"
          defaultValue={selected ?? ""}
          className="min-w-[260px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          {variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          View
        </button>
      </form>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 print:hidden">
        <StatTile label="Movements" value={entries.length} />
        <StatTile label="Current balance" value={entries.length > 0 ? entries[entries.length - 1]!.balance.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "0"} tone="accent" />
      </div>

      {entries.length === 0 ? (
        <Card>
          <EmptyState icon={<ChartIcon className="h-5 w-5" />} title="No movements recorded." description="Pick another product, or nothing has moved this item's stock yet." />
        </Card>
      ) : (
        <>
        <ReportExportBar
          filename="stock-card"
          headers={["Date", "Warehouse", "Type", "Direction", "Qty", "Unit cost", "Balance"]}
          rows={entries.map((e) => [e.date.toISOString().slice(0, 16).replace("T", " "), e.warehouseName, e.movementType, e.direction, e.quantity, e.unitCost, e.balance])}
        />
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Warehouse</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5 text-right">Qty</th>
                <th className="px-4 py-2.5 text-right">Unit cost</th>
                <th className="px-4 py-2.5 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 text-slate-600">{e.date.toISOString().slice(0, 16).replace("T", " ")}</td>
                  <td className="px-4 py-2.5 text-slate-900">{e.warehouseName}</td>
                  <td className="px-4 py-2.5 capitalize text-slate-600">{e.movementType.replace(/_/g, " ")}</td>
                  <td className={`px-4 py-2.5 text-right font-medium ${e.direction === "in" ? "text-success-700" : "text-rose-700"}`}>
                    {e.direction === "in" ? "+" : "-"}
                    {e.quantity.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{e.unitCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-slate-900">{e.balance.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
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
