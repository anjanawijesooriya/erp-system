import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card, EmptyState } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { AccessRestricted } from "@/components/access-restricted";
import { ChartIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { REPORT_SOURCES, filterByDateRange, type ReportSourceKey } from "@/lib/report-builder";

function defaultFromTo() {
  const to = new Date().toISOString().slice(0, 10);
  const from = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
  return { from, to };
}

export default async function ReportBuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ source?: string; from?: string; to?: string; columns?: string | string[]; generate?: string }>;
}) {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.REPORTS_VIEW))) return <AccessRestricted />;
  const params = await searchParams;
  const { from: defaultFrom, to: defaultTo } = defaultFromTo();

  const source = (params.source && params.source in REPORT_SOURCES ? params.source : "sales_invoices") as ReportSourceKey;
  const from = params.from || defaultFrom;
  const to = params.to || defaultTo;
  const def = REPORT_SOURCES[source];
  const selectedColumnKeys = params.columns ? (Array.isArray(params.columns) ? params.columns : [params.columns]) : def.columns.map((c) => c.key);
  const generated = params.generate === "1";

  let rows: any[] = [];
  if (generated) {
    const all = await def.fetch(tenantId);
    rows = filterByDateRange(all, def.dateOf, from, to);
  }

  const activeColumns = def.columns.filter((c) => selectedColumnKeys.includes(c.key));

  return (
    <main className="mx-auto max-w-5xl p-8 print:max-w-none">
      <ReportPrintHeader title={def.label} subtitle={`${from} to ${to}`} />
      <div className="print:hidden">
      <PageHeader
        title="Advance report generation"
        description="Pick a data source, a date range and the columns you need, then generate."
        icon={<ChartIcon className="h-5 w-5" />}
      />

      <Card className="mb-6 p-4">
        <form method="get" className="flex flex-col gap-4">
          <input type="hidden" name="generate" value="1" />
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Data source</label>
              <select
                name="source"
                defaultValue={source}
                className="min-w-[200px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
              >
                {Object.entries(REPORT_SOURCES).map(([key, s]) => (
                  <option key={key} value={key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">From</label>
              <input type="date" name="from" defaultValue={from} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">To</label>
              <input type="date" name="to" defaultValue={to} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500">Columns</label>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5">
              {def.columns.map((c) => (
                <label key={c.key} className="flex items-center gap-1.5 text-sm text-slate-600">
                  <input type="checkbox" name="columns" value={c.key} defaultChecked={selectedColumnKeys.includes(c.key)} className="rounded border-slate-300" />
                  {c.header}
                </label>
              ))}
            </div>
          </div>

          <div>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
              Generate report
            </button>
          </div>
        </form>
      </Card>
      </div>

      {!generated ? (
        <Card>
          <EmptyState icon={<ChartIcon className="h-5 w-5" />} title="No report generated yet." description="Choose a data source and date range, then click Generate." />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={<ChartIcon className="h-5 w-5" />} title="No rows in this range." description="Try a wider date range or a different data source." />
        </Card>
      ) : (
        <>
          <ReportExportBar
            filename={`${source}-report`}
            headers={activeColumns.map((c) => c.header)}
            rows={rows.map((r) => activeColumns.map((c) => c.value(r)))}
          />
          <Card className="overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  {activeColumns.map((c) => (
                    <th key={c.key} className="px-4 py-2.5">
                      {c.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                    {activeColumns.map((c) => {
                      const v = c.value(r);
                      return (
                        <td key={c.key} className={`px-4 py-2.5 ${typeof v === "number" ? "text-right font-medium text-slate-900" : "text-slate-600"}`}>
                          {typeof v === "number" ? v.toLocaleString(undefined, { minimumFractionDigits: 2 }) : v}
                        </td>
                      );
                    })}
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
