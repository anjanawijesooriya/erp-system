import Link from "next/link";
import { notFound } from "next/navigation";
import { assertAccountantHasTenantAccess, getTenantName } from "@erp/core/accountant-portal";
import { getTrialBalance, listJournalEntries } from "@erp/core/accounting";
import { getSalesByDay, getStockValuation } from "@erp/core/reports";
import { listReceivablesAging } from "@erp/core/sales";
import { listPayablesAging } from "@erp/core/purchasing";
import { Card, StatTile } from "@erp/ui/card";
import { requireAccountantSession } from "@/lib/accountant-session";
import { InternalShell, InternalTopbar } from "@/components/internal-topbar";
import { ChevronIcon } from "@/components/icons";
import { accountantLogoutAction } from "../actions";

function monthToDateRange() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const to = now.toISOString().slice(0, 10);
  return { from, to };
}

/**
 * Read-only for now: `canPostJournals` is recorded on the link (see
 * accountant_tenant_links) for a future posting UI, but actually posting
 * requires `journal_entries.created_by_user_id` to resolve to a row in
 * this tenant's `users` table, which an accountant deliberately isn't
 * (see accountants vs. users in schema/accountant-portal.ts) — wiring
 * that up needs either a nullable posted-by-accountant column or a
 * synthetic per-tenant "accountant" user, left for a follow-up rather
 * than bolted on here.
 */
export default async function AccountantTenantPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params;
  const session = await requireAccountantSession();

  let link;
  try {
    link = await assertAccountantHasTenantAccess(session.accountantId, tenantId);
  } catch {
    notFound();
  }

  const [tenant, trialBalance, journalEntries, salesByDay, receivables, payables, valuation] = await Promise.all([
    getTenantName(tenantId),
    getTrialBalance(tenantId),
    listJournalEntries(tenantId),
    getSalesByDay(tenantId, monthToDateRange()),
    listReceivablesAging(tenantId),
    listPayablesAging(tenantId),
    getStockValuation(tenantId),
  ]);
  if (!tenant) notFound();

  const totalDebit = trialBalance.reduce((s, r) => s + Number(r.totalDebit), 0);
  const totalCredit = trialBalance.reduce((s, r) => s + Number(r.totalCredit), 0);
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
          You&apos;re viewing {tenant.name}&apos;s books as an invited accountant. This view is read-only.
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-4">
          <StatTile label="Revenue (MTD)" value={revenueMtd.toLocaleString(undefined, { minimumFractionDigits: 2 })} />
          <StatTile label="Receivables" value={totalReceivables.toLocaleString(undefined, { minimumFractionDigits: 2 })} />
          <StatTile label="Payables" value={totalPayables.toLocaleString(undefined, { minimumFractionDigits: 2 })} />
          <StatTile label="Stock valuation" value={Number(valuation.totalValue).toLocaleString(undefined, { minimumFractionDigits: 2 })} />
        </div>

        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Trial balance</h2>
        <Card className="mb-8 overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Account</th>
                <th className="px-4 py-2.5">Debit</th>
                <th className="px-4 py-2.5">Credit</th>
              </tr>
            </thead>
            <tbody>
              {trialBalance.map((r) => (
                <tr key={r.accountCode} className="border-t border-slate-100">
                  <td className="px-4 py-2.5">
                    {r.accountCode} — {r.accountName}
                  </td>
                  <td className="px-4 py-2.5">{Number(r.totalDebit).toLocaleString()}</td>
                  <td className="px-4 py-2.5">{Number(r.totalCredit).toLocaleString()}</td>
                </tr>
              ))}
              <tr className="border-t border-slate-200 font-medium">
                <td className="px-4 py-2.5">Total</td>
                <td className="px-4 py-2.5">{totalDebit.toLocaleString()}</td>
                <td className="px-4 py-2.5">{totalCredit.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
        </Card>

        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Recent journal entries</h2>
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Doc #</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Memo</th>
              </tr>
            </thead>
            <tbody>
              {journalEntries.slice(0, 25).map((e) => (
                <tr key={e.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5">{e.docNumber}</td>
                  <td className="px-4 py-2.5">{e.entryDate}</td>
                  <td className="px-4 py-2.5">{e.memo}</td>
                </tr>
              ))}
              {journalEntries.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                    No journal entries yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
      </main>
    </InternalShell>
  );
}
