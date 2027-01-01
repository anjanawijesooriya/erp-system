import { getReconciliationComparison } from "@erp/core/pilot";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader, Card, EmptyState } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { getBranchOptions } from "@/lib/branch-options";
import { ClipboardIcon } from "@/components/icons";
import { ReconciliationEntryForm } from "./reconciliation-form";

const METRIC_LABELS: Record<string, string> = {
  sales: "Sales",
  cash: "Cash in hand",
  stock_value: "Stock value",
};

export default async function ReconciliationPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const [rows, branches, canManage] = await Promise.all([
    getReconciliationComparison(tenantId, branchId),
    getBranchOptions(tenantId, branchIds),
    can(userId, PERMISSIONS.RECONCILIATION_MANAGE),
  ]);

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Weekly reconciliation"
        description="Enter the shop's manually-kept figure for a day; the system figure is computed live from the ledger so it's always current. Large variances are usually a missed or duplicated entry — check the day's documents first."
        icon={<ClipboardIcon className="h-5 w-5" />}
      />

      {canManage && (
        <div className="mb-6">
          <ReconciliationEntryForm branches={branches} />
        </div>
      )}

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={<ClipboardIcon className="h-5 w-5" />} title="No reconciliation entries yet." description="Record a figure above to compare against the ledger." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Comparison history</h3>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Metric</th>
                <th className="px-4 py-2.5 text-right">System</th>
                <th className="px-4 py-2.5 text-right">Manual</th>
                <th className="px-4 py-2.5 text-right">Variance</th>
                <th className="px-4 py-2.5">Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const matches = Math.abs(Number(r.variance)) <= 0.01;
                return (
                  <tr key={i} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 text-slate-600">{r.entryDate}</td>
                    <td className="px-4 py-2.5 text-slate-900">{METRIC_LABELS[r.metric]}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">{Number(r.systemValue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">{Number(r.manualValue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    <td className="px-4 py-2.5 text-right">
                      <Badge tone={matches ? "accent" : "amber"}>{Number(r.variance).toLocaleString(undefined, { minimumFractionDigits: 2 })}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">{r.note ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </main>
  );
}
