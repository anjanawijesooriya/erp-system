import { listActiveEmployees, listPayrollRuns } from "@erp/core/hr";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { ModuleGate } from "@/components/module-gate";
import { AccessRestricted } from "@/components/access-restricted";
import { getBranchOptions } from "@/lib/branch-options";
import { WalletIcon } from "@/components/icons";
import { PayrollClient } from "./payroll-client";

export default async function PayrollPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  if (!(await can(userId, PERMISSIONS.PAYROLL_VIEW))) return <AccessRestricted />;

  const [allRuns, branches, canProcess, allActiveEmployees] = await Promise.all([
    listPayrollRuns(tenantId),
    getBranchOptions(tenantId, branchIds),
    can(userId, PERMISSIONS.PAYROLL_PROCESS),
    listActiveEmployees(tenantId),
  ]);

  // PAYROLL_VIEW is also granted to BranchManager, whose role can be scoped
  // to one branch - don't show every other branch's payroll/salary data.
  const runs = branchIds ? allRuns.filter((r) => branchIds.includes(r.branchId)) : allRuns;
  const activeEmployees = branchIds ? allActiveEmployees.filter((e) => branchIds.includes(e.branchId)) : allActiveEmployees;

  const employees = activeEmployees.map((e) => ({ id: e.id, name: e.name, branchId: e.branchId }));

  const rows = runs.map((r) => ({
    id: r.id,
    periodYear: r.periodYear,
    periodMonth: r.periodMonth,
    branchName: r.branch?.name ?? "—",
    status: r.status,
    employeeCount: r.lines.length,
    grossTotal: r.lines.reduce((sum, l) => sum + Number(l.grossSalary), 0),
    netTotal: r.lines.reduce((sum, l) => sum + Number(l.netSalary), 0),
  }));

  return (
    <ModuleGate tenantId={tenantId} moduleKey="payroll">
      <main className="mx-auto max-w-5xl p-8">
        <PageHeader
          title="Payroll"
          description="Run and track monthly payroll for all branches."
          icon={<WalletIcon className="h-5 w-5" />}
        />

        <PayrollClient runs={rows} branches={branches} canProcess={canProcess} employees={employees} />
      </main>
    </ModuleGate>
  );
}
