import Link from "next/link";
import { notFound } from "next/navigation";
import { assertAccountantHasTenantAccess, getTenantName } from "@erp/core/accountant-portal";
import { getBalanceSheet, getProfitAndLoss, getTrialBalance, listAccounts, listJournalEntries } from "@erp/core/accounting";
import { getSalesByDay, getStockValuation } from "@erp/core/reports";
import { listReceivablesAging } from "@erp/core/sales";
import { listPayablesAging } from "@erp/core/purchasing";
import { StatTile } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { DataTable, type DataTableColumn } from "@erp/ui/data-table";
import { requireAccountantSession } from "@/lib/accountant-session";
import { InternalShell, InternalTopbar } from "@/components/internal-topbar";
import { getBranchOptions } from "@/lib/branch-options";
import { ChevronIcon } from "@/components/icons";
import { accountantLogoutAction } from "../actions";
import { AccountantReportTabs } from "./report-tabs";
import { AccountantJournalForm } from "./journal-form";

function monthToDateRange() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const to = now.toISOString().slice(0, 10);
  return { from, to };
}

export default async function AccountantTenantPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params;
  const session = await requireAccountantSession();

  let link;
  try {
    link = await assertAccountantHasTenantAccess(session.accountantId, tenantId);
  } catch {
    notFound();
  }

  const range = monthToDateRange();
  const [tenant, trialBalance, pl, bs, journalEntries, salesByDay, receivables, payables, valuation, branches, accounts] =
    await Promise.all([
      getTenantName(tenantId),
      getTrialBalance(tenantId),
      getProfitAndLoss(tenantId, range),
      getBalanceSheet(tenantId, range.to),
      listJournalEntries(tenantId),
      getSalesByDay(tenantId, range),
      listReceivablesAging(tenantId),
      listPayablesAging(tenantId),
      getStockValuation(tenantId),
      getBranchOptions(tenantId),
      listAccounts(tenantId),
    ]);
  if (!tenant) notFound();

  const journalColumns: DataTableColumn<(typeof journalEntries)[number]>[] = [
    { key: "doc", header: "Doc #", render: (e) => e.docNumber },
    { key: "date", header: "Date", hideBelow: "sm", render: (e) => e.entryDate },
    { key: "memo", header: "Memo", render: (e) => e.memo },
    {
      key: "postedBy",
      header: "Posted by",
      render: (e) =>
        e.createdByAccountantEmail ? (
          <Badge tone="slate">You{e.createdByAccountantEmail === session.email ? "" : ` (${e.createdByAccountantEmail})`}</Badge>
        ) : (
          <span className="text-slate-400">This company</span>
        ),
    },
  ];

  const revenueMtd = salesByDay.reduce((s, r) => s + Number(r.totalSales), 0);
  const totalReceivables = receivables.reduce((s, r) => s + Number(r.amountDue), 0);
  const totalPayables = payables.reduce((s, r) => s + Number(r.amountDue), 0);

  return (
    <InternalShell>
      <InternalTopbar
        label="Accountant portal"
        title="Nexora ERP"
        subtitle={`Signed in as ${session.email}`}
        logoutAction={accountantLogoutAction}
      />

      <main className="mx-auto max-w-4xl p-8">
        <div className="flex items-center justify-between">
          <Link href="/accountant" className="flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:text-brand-800">
            <ChevronIcon className="h-3.5 w-3.5 rotate-180" />
            Your companies
          </Link>
          <span className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {link.canPostJournals ? "Posting access" : "View only"}
          </span>
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{tenant.name}</h1>

        <div className="mb-6 mt-3 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3 text-xs text-brand-800">
          You&apos;re viewing {tenant.name}&apos;s books as an invited accountant.{" "}
          {link.canPostJournals
            ? "This company has given you posting access — you can add manual journal entries below."
            : "This view is read-only."}
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-4">
          <StatTile label="Revenue (MTD)" value={revenueMtd.toLocaleString(undefined, { minimumFractionDigits: 2 })} />
          <StatTile label="Receivables" value={totalReceivables.toLocaleString(undefined, { minimumFractionDigits: 2 })} />
          <StatTile label="Payables" value={totalPayables.toLocaleString(undefined, { minimumFractionDigits: 2 })} />
          <StatTile label="Stock valuation" value={Number(valuation.totalValue).toLocaleString(undefined, { minimumFractionDigits: 2 })} />
        </div>

        <AccountantReportTabs trialBalance={trialBalance} pl={pl} bs={bs} />

        {link.canPostJournals && branches.length > 0 && accounts.length > 0 && (
          <div className="mb-8">
            <AccountantJournalForm
              tenantId={tenantId}
              branches={branches}
              accounts={accounts.map((a) => ({ code: a.code, name: a.name }))}
            />
          </div>
        )}

        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Recent journal entries</h2>
        <DataTable
          columns={journalColumns}
          rows={journalEntries.slice(0, 25)}
          rowKey={(e) => e.id}
          emptyTitle="No journal entries yet."
        />
      </main>
    </InternalShell>
  );
}
