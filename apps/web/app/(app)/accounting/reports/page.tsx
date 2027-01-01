import { getBalanceSheet, getDailyProfitAndLoss, getProfitAndLoss, getTrialBalance } from "@erp/core/accounting";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card } from "@erp/ui/card";
import { DataTable, type DataTableColumn } from "@erp/ui/data-table";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { ModuleGate } from "@/components/module-gate";
import { AccessRestricted } from "@/components/access-restricted";
import { BalanceSheetSummaryChart, ExpenseBreakdownChart, ProfitLossSummaryChart } from "@/components/charts";
import { PLCalendarChart } from "@/components/pl-calendar";
import { ReceiptIcon, BuildingIcon, WalletIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { formatMoney } from "@erp/ui/format";

function today() {
  return new Date().toISOString().slice(0, 10);
}
function startOfYear() {
  return `${new Date().getFullYear()}-01-01`;
}
function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}
function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  // Plain integer month arithmetic, not Date/toISOString (which round-trips
  // through UTC and can land on the wrong month in a timezone ahead of it).
  const total = y! * 12 + (m! - 1) + delta;
  const newYear = Math.floor(total / 12);
  const newMonth = (total % 12) + 1;
  return `${newYear}-${String(newMonth).padStart(2, "0")}`;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; asOf?: string; plMonth?: string }>;
}) {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.REPORTS_FINANCIAL_VIEW))) return <AccessRestricted />;

  const { from = startOfYear(), to = today(), asOf = today(), plMonth = currentMonth() } = await searchParams;
  const branchId = await getActiveBranchFilter(tenantId);

  const [trialBalance, pl, bs, dailyPL] = await Promise.all([
    getTrialBalance(tenantId, { from, to }, branchId),
    getProfitAndLoss(tenantId, { from, to }, branchId),
    getBalanceSheet(tenantId, asOf, branchId),
    getDailyProfitAndLoss(tenantId, plMonth, branchId),
  ]);

  const trialBalanceColumns: DataTableColumn<(typeof trialBalance)[number]>[] = [
    { key: "code", header: "Code", render: (r) => r.accountCode },
    { key: "name", header: "Account", render: (r) => r.accountName },
    { key: "debit", header: "Debit", align: "right", render: (r) => formatMoney(r.totalDebit) },
    { key: "credit", header: "Credit", align: "right", render: (r) => formatMoney(r.totalCredit) },
    { key: "balance", header: "Balance", align: "right", className: "font-medium", render: (r) => formatMoney(r.balance) },
  ];

  return (
    <ModuleGate tenantId={tenantId} moduleKey="accounting">
    <main className="mx-auto max-w-5xl p-8 print:max-w-none">
      <ReportPrintHeader title="Financial Reports" subtitle={`${from} to ${to} · as of ${asOf}`} />
      <div className="print:hidden">
      <PageHeader
        title="Financial reports"
        description="Revenue, costs and balances over any date range."
        icon={<ReceiptIcon className="h-5 w-5" />}
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <a href="#profit-and-loss" className="block">
          <Card className="flex flex-col gap-2.5 p-5 transition-colors hover:border-brand-300">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-brand-50 text-brand-700">
              <ReceiptIcon className="h-4.5 w-4.5" />
            </span>
            <h3 className="text-[15px] font-semibold text-slate-900">Profit &amp; loss</h3>
            <p className="text-[13px] leading-relaxed text-slate-500">Revenue and expenses over your chosen date range.</p>
          </Card>
        </a>
        <a href="#balance-sheet" className="block">
          <Card className="flex flex-col gap-2.5 p-5 transition-colors hover:border-brand-300">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-success-50 text-success-700">
              <BuildingIcon className="h-4.5 w-4.5" />
            </span>
            <h3 className="text-[15px] font-semibold text-slate-900">Balance sheet</h3>
            <p className="text-[13px] leading-relaxed text-slate-500">Assets, liabilities and equity as of a chosen date.</p>
          </Card>
        </a>
        <a href="#trial-balance" className="block">
          <Card className="flex flex-col gap-2.5 p-5 transition-colors hover:border-brand-300">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-warning-50 text-warning-700">
              <WalletIcon className="h-4.5 w-4.5" />
            </span>
            <h3 className="text-[15px] font-semibold text-slate-900">Trial balance</h3>
            <p className="text-[13px] leading-relaxed text-slate-500">Every account's debit and credit balance, checked for agreement.</p>
          </Card>
        </a>
      </div>

      <form className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white shadow-sm p-4 text-sm">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">P&L / Trial balance from</label>
          <input name="from" type="date" defaultValue={from} className="rounded-md border border-slate-300 px-3 py-2" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">to</label>
          <input name="to" type="date" defaultValue={to} className="rounded-md border border-slate-300 px-3 py-2" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Balance sheet as of</label>
          <input name="asOf" type="date" defaultValue={asOf} className="rounded-md border border-slate-300 px-3 py-2" />
        </div>
        <button type="submit" className="rounded-md border border-slate-300 px-3 py-2">
          Update
        </button>
      </form>
      </div>

      <section id="trial-balance" className="mb-8">
        <h2 className="mb-2 text-sm font-semibold uppercase text-slate-500">Trial balance ({from} – {to})</h2>
        {trialBalance.length > 0 && (
          <ReportExportBar
            filename={`trial-balance-${from}-to-${to}`}
            headers={["Code", "Account", "Debit", "Credit", "Balance"]}
            rows={trialBalance.map((r) => [r.accountCode, r.accountName, r.totalDebit, r.totalCredit, r.balance])}
          />
        )}
        <DataTable
          columns={trialBalanceColumns}
          rows={trialBalance}
          rowKey={(r) => r.accountCode}
          emptyTitle="No activity in this range."
        />
      </section>

      <section id="profit-and-loss" className="mb-8">
        <h2 className="mb-2 text-sm font-semibold uppercase text-slate-500">Profit &amp; loss ({from} – {to})</h2>
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 text-sm">
          <ProfitLossSummaryChart
            totalIncome={Number(pl.totalIncome)}
            totalExpenses={Number(pl.totalExpenses)}
            netProfit={Number(pl.netProfit)}
          />
          <div className="mt-4 flex items-center justify-between">
            <div className="font-medium">Daily P&amp;L calendar</div>
            <div className="flex items-center gap-2 text-xs print:hidden">
              <a
                href={`?from=${from}&to=${to}&asOf=${asOf}&plMonth=${shiftMonth(plMonth, -1)}#profit-and-loss`}
                className="rounded-md border border-slate-300 px-2 py-1 font-medium text-slate-600 hover:bg-slate-50"
              >
                ← Prev
              </a>
              <span className="font-semibold text-slate-700">{plMonth}</span>
              <a
                href={`?from=${from}&to=${to}&asOf=${asOf}&plMonth=${shiftMonth(plMonth, 1)}#profit-and-loss`}
                className="rounded-md border border-slate-300 px-2 py-1 font-medium text-slate-600 hover:bg-slate-50"
              >
                Next →
              </a>
            </div>
          </div>
          <div className="mt-3">
            <PLCalendarChart month={plMonth} days={dailyPL} />
          </div>
          {pl.expenses.length > 0 && (
            <div className="mt-6">
              <div className="mb-2 font-medium">Where it went</div>
              <ExpenseBreakdownChart data={pl.expenses.map((r) => ({ category: r.accountName, amount: Number(r.amount) }))} />
            </div>
          )}
          <div className="mb-2 mt-4 font-medium">Income</div>
          {pl.income.map((r) => (
            <div key={r.accountCode} className="flex justify-between py-0.5">
              <span>{r.accountName}</span>
              <span>{formatMoney(r.amount)}</span>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t border-slate-200 pt-1 font-medium">
            <span>Total income</span>
            <span>{formatMoney(pl.totalIncome)}</span>
          </div>
          <div className="mb-2 mt-4 font-medium">Expenses</div>
          {pl.expenses.map((r) => (
            <div key={r.accountCode} className="flex justify-between py-0.5">
              <span>{r.accountName}</span>
              <span>{formatMoney(r.amount)}</span>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t border-slate-200 pt-1 font-medium">
            <span>Total expenses</span>
            <span>{formatMoney(pl.totalExpenses)}</span>
          </div>
          <div className="mt-4 flex justify-between border-t border-slate-300 pt-2 text-base font-semibold">
            <span>Net profit</span>
            <span>{formatMoney(pl.netProfit)}</span>
          </div>
        </div>
      </section>

      <section id="balance-sheet">
        <h2 className="mb-2 text-sm font-semibold uppercase text-slate-500">Balance sheet (as of {asOf})</h2>
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 text-sm">
          <BalanceSheetSummaryChart
            totalAssets={Number(bs.totalAssets)}
            totalLiabilities={Number(bs.totalLiabilities)}
            totalEquity={Number(bs.totalEquity) + Number(bs.unclosedNetIncome)}
          />
          <div className="mb-2 mt-4 font-medium">Assets</div>
          {bs.assets.map((r) => (
            <div key={r.accountCode} className="flex justify-between py-0.5">
              <span>{r.accountName}</span>
              <span>{formatMoney(r.amount)}</span>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t border-slate-200 pt-1 font-medium">
            <span>Total assets</span>
            <span>{formatMoney(bs.totalAssets)}</span>
          </div>

          <div className="mb-2 mt-4 font-medium">Liabilities</div>
          {bs.liabilities.map((r) => (
            <div key={r.accountCode} className="flex justify-between py-0.5">
              <span>{r.accountName}</span>
              <span>{formatMoney(r.amount)}</span>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t border-slate-200 pt-1 font-medium">
            <span>Total liabilities</span>
            <span>{formatMoney(bs.totalLiabilities)}</span>
          </div>

          <div className="mb-2 mt-4 font-medium">Equity</div>
          {bs.equity.map((r) => (
            <div key={r.accountCode} className="flex justify-between py-0.5">
              <span>{r.accountName}</span>
              <span>{formatMoney(r.amount)}</span>
            </div>
          ))}
          <div className="flex justify-between py-0.5">
            <span>Net income (unclosed)</span>
            <span>{formatMoney(bs.unclosedNetIncome)}</span>
          </div>
          <div className="mt-2 flex justify-between border-t border-slate-200 pt-1 font-medium">
            <span>Total equity</span>
            <span>{formatMoney(Number(bs.totalEquity) + Number(bs.unclosedNetIncome))}</span>
          </div>
        </div>
      </section>
      <ReportPrintFooter />
    </main>
    </ModuleGate>
  );
}
