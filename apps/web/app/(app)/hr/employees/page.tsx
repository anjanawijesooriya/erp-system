import { listEmployees } from "@erp/core/hr";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { ModuleGate } from "@/components/module-gate";
import { AccessRestricted } from "@/components/access-restricted";
import { getBranchOptions } from "@/lib/branch-options";
import { UsersIcon } from "@/components/icons";
import { EmployeesClient } from "./employees-client";

export default async function EmployeesPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  if (!(await can(userId, PERMISSIONS.EMPLOYEE_VIEW))) return <AccessRestricted />;

  const [allEmployees, branches, canManage] = await Promise.all([
    listEmployees(tenantId),
    getBranchOptions(tenantId, branchIds),
    can(userId, PERMISSIONS.EMPLOYEE_MANAGE),
  ]);

  // EMPLOYEE_VIEW is also granted to BranchManager, whose role can be scoped
  // to one branch - don't show every other branch's salary/bank data.
  const employees = branchIds ? allEmployees.filter((e) => branchIds.includes(e.branchId)) : allEmployees;

  const branchCount = new Set(employees.map((e) => e.branchId)).size;

  const rows = employees.map((e) => ({
    id: e.id,
    branchId: e.branchId,
    employeeNumber: e.employeeNumber,
    name: e.name,
    nic: e.nic,
    phone: e.phone,
    designation: e.designation,
    branchName: e.branch?.name ?? "—",
    basicSalary: e.basicSalary,
    fixedAllowances: e.fixedAllowances,
    epfMemberNumber: e.epfMemberNumber,
    etfMemberNumber: e.etfMemberNumber,
    bankName: e.bankName,
    bankAccountNumber: e.bankAccountNumber,
    status: e.status,
    dateOfJoining: e.dateOfJoining,
    isLinked: !!e.linkedUserId,
  }));

  return (
    <ModuleGate tenantId={tenantId} moduleKey="payroll">
      <main className="mx-auto max-w-5xl p-8">
        <PageHeader
          title="Employees"
          description={`${rows.length} employee${rows.length === 1 ? "" : "s"}${branchCount > 0 ? ` across ${branchCount} branch${branchCount === 1 ? "" : "es"}` : ""}`}
          icon={<UsersIcon className="h-5 w-5" />}
        />

        <EmployeesClient employees={rows} branches={branches} canManage={canManage} />
      </main>
    </ModuleGate>
  );
}
