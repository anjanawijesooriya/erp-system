import { listBankAccountTransactions, listBankAccounts, listReconciliations } from "@erp/core/accounting";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card, EmptyState, StatTile } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { ModuleGate } from "@/components/module-gate";
import { AccessRestricted } from "@/components/access-restricted";
import { BuildingIcon } from "@/components/icons";
import { ReconciliationForm } from "./reconciliation-form";

export default async function BankReconciliationPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string }>;
}) {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.BANK_RECONCILIATION_MANAGE))) return <AccessRestricted />;

  const { account } = await searchParams;
  const branchId = await getActiveBranchFilter(tenantId);
  const [namedAccounts, canManage] = await Promise.all([
    listBankAccounts(tenantId, branchId),
    can(userId, PERMISSIONS.BANK_RECONCILIATION_MANAGE),
  ]);

  // The two seeded system accounts (every tenant has them) always appear,
  // plus any named bank/cash accounts added under Accounting > Bank Accounts.
  const accountOptions = [
    { code: "1010", label: "Bank (1010)" },
    { code: "1000", label: "Cash in Hand (1000)" },
    ...namedAccounts
      .filter((a) => a.isActive)
      .map((a) => ({ code: a.ledgerAccount.code, label: `${a.name} (${a.ledgerAccount.code})` })),
  ];
  const selectedCode = account && accountOptions.some((o) => o.code === account) ? account : "1010";

  const [transactions, reconciliations] = await Promise.all([
    listBankAccountTransactions(tenantId, selectedCode),
    listReconciliations(tenantId, selectedCode),
  ]);

  const ledgerBalance = transactions.reduce((sum, t) => sum + (Number(t.debit) - Number(t.credit)), 0);
  const unmatched = transactions.filter((t) => !t.isReconciled).length;

  return (
    <ModuleGate tenantId={tenantId} moduleKey="accounting">
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Bank reconciliation"
        description="Match your bank statement against the ledger to confirm they agree."
        icon={<BuildingIcon className="h-5 w-5" />}
      />

      <form method="get" className="mb-4 flex items-center gap-2">
        <label className="text-sm font-medium text-slate-600" htmlFor="account">
          Account
        </label>
        <select
          id="account"
          name="account"
          defaultValue={selectedCode}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          {accountOptions.map((o) => (
            <option key={o.code} value={o.code}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          View
        </button>
      </form>

      <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3">
        <StatTile label={`Ledger balance (${selectedCode})`} value={ledgerBalance.toLocaleString(undefined, { maximumFractionDigits: 0 })} />
        <StatTile label="Unmatched items" value={unmatched} tone="amber" />
        <StatTile label="Completed reconciliations" value={reconciliations.length} />
      </div>

      {canManage && (
        <div className="mb-6">
          <ReconciliationForm transactions={transactions} bankAccountCode={selectedCode} />
        </div>
      )}

      {reconciliations.length === 0 ? (
        <Card>
          <EmptyState icon={<BuildingIcon className="h-5 w-5" />} title="No reconciliations completed yet." description="Complete one above once your statement arrives." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Statement date</th>
                <th className="px-4 py-2.5 text-right">Statement balance</th>
                <th className="px-4 py-2.5 text-right">Items</th>
              </tr>
            </thead>
            <tbody>
              {reconciliations.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 text-slate-900">{r.statementDate}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-slate-900">{Number(r.statementBalance).toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{r.items.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </main>
    </ModuleGate>
  );
}
