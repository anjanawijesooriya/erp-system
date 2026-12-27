import { getAccountingOverview, getAgingSummary, getMonthlyRevenueExpense, getProfitAndLoss } from "@erp/core/accounting";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card, StatTile } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { ModuleGate } from "@/components/module-gate";
import { AccessRestricted } from "@/components/access-restricted";
import { AgingChart, ExpenseBreakdownChart, RevenueExpenseChart } from "@/components/charts";
import { BuildingIcon } from "@/components/icons";

function today() {
  return new Date().toISOString().slice(0, 10);
}
function startOfMonth() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}

export default async function AccountingOverviewPage() {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.REPORTS_FINANCIAL_VIEW))) return <AccessRestricted />;
  const branchId = await getActiveBranchFilter(tenantId);

  const [overview, monthlyFinancials, aging, mtdPl] = await Promise.all([
    getAccountingOverview(tenantId, branchId),
    getMonthlyRevenueExpense(tenantId, 6, branchId),
    getAgingSummary(tenantId, branchId),
    getProfitAndLoss(tenantId, { from: startOfMonth(), to: today() }, branchId),
  ]);

  const netProfitMtd = Number(mtdPl.netProfit);
  const totalOutstanding = aging.reduce((sum, b) => sum + b.receivables + b.payables, 0);

  return (
    <ModuleGate tenantId={tenantId} moduleKey="accounting">
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Accounting overview"
        description="Where the money is, where it's going, and who still owes what — at a glance."
        icon={<BuildingIcon className="h-5 w-5" />}
      />

      <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatTile label="Cash + bank on hand" value={overview.cashPosition.toLocaleString(undefined, { maximumFractionDigits: 0 })} />
        <StatTile label="Receivables" value={overview.receivables.toLocaleString(undefined, { maximumFractionDigits: 0 })} tone="accent" />
        <StatTile label="Payables" value={overview.payables.toLocaleString(undefined, { maximumFractionDigits: 0 })} tone="amber" />
        <StatTile
          label="Net profit (this month)"
          value={netProfitMtd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          tone={netProfitMtd >= 0 ? "accent" : "rose"}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase text-slate-500">Revenue vs. expenses (6 months)</h2>
          <Card className="p-4">
            <RevenueExpenseChart data={monthlyFinancials} />
          </Card>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase text-slate-500">This month's expenses, by category</h2>
          <Card className="p-4">
            <ExpenseBreakdownChart data={mtdPl.expenses.map((r) => ({ category: r.accountName, amount: Number(r.amount) }))} />
          </Card>
        </section>

        <section className="lg:col-span-2">
          <h2 className="mb-2 text-sm font-semibold uppercase text-slate-500">
            Receivables &amp; payables by age {totalOutstanding === 0 && <span className="font-normal normal-case text-slate-400">— nothing outstanding</span>}
          </h2>
          <Card className="p-4">
            <AgingChart data={aging} />
          </Card>
        </section>
      </div>
    </main>
    </ModuleGate>
  );
}
