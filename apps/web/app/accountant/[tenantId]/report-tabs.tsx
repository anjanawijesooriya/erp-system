"use client";

import { useState } from "react";
import { Card } from "@erp/ui/card";
import { DataTable, type DataTableColumn } from "@erp/ui/data-table";
import { BalanceSheetSummaryChart, ProfitLossSummaryChart } from "@/components/charts";
import type { BalanceSheetResult, ProfitAndLossResult, TrialBalanceRow } from "@erp/core/accounting";

type TrialBalanceDisplayRow = TrialBalanceRow & { isTotal?: boolean };

const TABS = ["Trial balance", "Profit & loss", "Balance sheet"] as const;

function LineRow({ name, amount }: { name: string; amount: string }) {
  return (
    <div className="flex justify-between py-0.5">
      <span>{name}</span>
      <span>{Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
    </div>
  );
}

export function AccountantReportTabs({
  trialBalance,
  pl,
  bs,
}: {
  trialBalance: TrialBalanceRow[];
  pl: ProfitAndLossResult;
  bs: BalanceSheetResult;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Trial balance");

  const totalDebit = trialBalance.reduce((s, r) => s + Number(r.totalDebit), 0);
  const totalCredit = trialBalance.reduce((s, r) => s + Number(r.totalCredit), 0);
  const totalEquityWithNetIncome = Number(bs.totalEquity) + Number(bs.unclosedNetIncome);

  const trialBalanceRows: TrialBalanceDisplayRow[] = [
    ...trialBalance,
    {
      accountCode: "__total__",
      accountName: "Total",
      type: "asset",
      balance: "0",
      totalDebit: String(totalDebit),
      totalCredit: String(totalCredit),
      isTotal: true,
    },
  ];

  const trialBalanceColumns: DataTableColumn<TrialBalanceDisplayRow>[] = [
    {
      key: "account",
      header: "Account",
      render: (r) => <span className={r.isTotal ? "font-medium text-slate-900" : undefined}>{r.isTotal ? "Total" : `${r.accountCode} — ${r.accountName}`}</span>,
    },
    {
      key: "debit",
      header: "Debit",
      render: (r) => <span className={r.isTotal ? "font-medium text-slate-900" : undefined}>{Number(r.totalDebit).toLocaleString()}</span>,
    },
    {
      key: "credit",
      header: "Credit",
      render: (r) => <span className={r.isTotal ? "font-medium text-slate-900" : undefined}>{Number(r.totalCredit).toLocaleString()}</span>,
    },
  ];

  return (
    <div className="mb-8">
      <div className="mb-3 flex gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`-mb-px rounded-t-md px-3 py-2 text-sm font-medium transition-colors ${
              tab === t
                ? "border border-b-0 border-slate-200 bg-white text-brand-700"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Trial balance" && (
        <DataTable
          className="rounded-tl-none"
          columns={trialBalanceColumns}
          rows={trialBalanceRows}
          rowKey={(r) => r.accountCode}
          emptyTitle="No account activity yet."
        />
      )}

      {tab === "Profit & loss" && (
        <Card className="rounded-tl-none p-4 text-sm">
          <ProfitLossSummaryChart
            totalIncome={Number(pl.totalIncome)}
            totalExpenses={Number(pl.totalExpenses)}
            netProfit={Number(pl.netProfit)}
          />
          <div className="mb-2 mt-4 font-medium">Income</div>
          {pl.income.map((r) => (
            <LineRow key={r.accountCode} name={r.accountName} amount={r.amount} />
          ))}
          <div className="mt-2 flex justify-between border-t border-slate-200 pt-1 font-medium">
            <span>Total income</span>
            <span>{Number(pl.totalIncome).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>

          <div className="mb-2 mt-4 font-medium">Expenses</div>
          {pl.expenses.map((r) => (
            <LineRow key={r.accountCode} name={r.accountName} amount={r.amount} />
          ))}
          <div className="mt-2 flex justify-between border-t border-slate-200 pt-1 font-medium">
            <span>Total expenses</span>
            <span>{Number(pl.totalExpenses).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>

          <div className="mt-4 flex justify-between border-t border-slate-300 pt-2 text-base font-semibold">
            <span>Net profit</span>
            <span>{Number(pl.netProfit).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
        </Card>
      )}

      {tab === "Balance sheet" && (
        <Card className="rounded-tl-none p-4 text-sm">
          <BalanceSheetSummaryChart
            totalAssets={Number(bs.totalAssets)}
            totalLiabilities={Number(bs.totalLiabilities)}
            totalEquity={totalEquityWithNetIncome}
          />
          <div className="mb-2 mt-4 font-medium">Assets</div>
          {bs.assets.map((r) => (
            <LineRow key={r.accountCode} name={r.accountName} amount={r.amount} />
          ))}
          <div className="mt-2 flex justify-between border-t border-slate-200 pt-1 font-medium">
            <span>Total assets</span>
            <span>{Number(bs.totalAssets).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>

          <div className="mb-2 mt-4 font-medium">Liabilities</div>
          {bs.liabilities.map((r) => (
            <LineRow key={r.accountCode} name={r.accountName} amount={r.amount} />
          ))}
          <div className="mt-2 flex justify-between border-t border-slate-200 pt-1 font-medium">
            <span>Total liabilities</span>
            <span>{Number(bs.totalLiabilities).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>

          <div className="mb-2 mt-4 font-medium">Equity</div>
          {bs.equity.map((r) => (
            <LineRow key={r.accountCode} name={r.accountName} amount={r.amount} />
          ))}
          <LineRow name="Net income (unclosed)" amount={bs.unclosedNetIncome} />
          <div className="mt-2 flex justify-between border-t border-slate-200 pt-1 font-medium">
            <span>Total equity</span>
            <span>{totalEquityWithNetIncome.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
        </Card>
      )}
    </div>
  );
}
