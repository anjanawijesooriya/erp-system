import { PERMISSIONS, can, getUserAccessibleBranchIds, listRoles } from "@erp/core/rbac";
import { listTenantUsers } from "@erp/core/tenants";
import { listEmployees } from "@erp/core/hr";
import { hasModule } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { AccessRestricted } from "@/components/access-restricted";
import { getBranchOptions } from "@/lib/branch-options";
import { UsersIcon } from "@/components/icons";
import { UsersClient } from "./users-client";

export default async function UsersPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  if (!(await can(userId, PERMISSIONS.USER_MANAGE))) return <AccessRestricted />;

  const [users, roles, branches, canManage, canAddEmployee, payrollEnabled, employees] = await Promise.all([
    listTenantUsers(tenantId),
    listRoles(tenantId),
    getBranchOptions(tenantId, branchIds),
    can(userId, PERMISSIONS.USER_MANAGE),
    can(userId, PERMISSIONS.EMPLOYEE_MANAGE),
    hasModule(tenantId, "payroll"),
    listEmployees(tenantId),
  ]);
  const employeeIdByUserId = new Map(employees.filter((e) => e.linkedUserId).map((e) => [e.linkedUserId!, e.id]));
  const linkedUserIds = new Set(employeeIdByUserId.keys());
  const unlinkedEmployees = employees
    .filter((e) => !e.linkedUserId && e.status === "active")
    .map((e) => ({ id: e.id, label: `${e.employeeNumber} — ${e.name}` }));

  const branchCount = new Set(
    users.flatMap((u) => u.roles.map((r) => r.branch?.id).filter(Boolean)),
  ).size;

  const rows = users.map((u) => {
    const roleNames = Array.from(new Set(u.roles.map((r) => r.role?.name).filter((n): n is string => !!n)));
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      isActive: u.isActive,
      isEmployee: linkedUserIds.has(u.id),
      linkedEmployeeId: employeeIdByUserId.get(u.id) ?? null,
      // The business owner isn't a payroll employee of their own company.
      isPayrollEligible: !roleNames.includes("Owner"),
      roleNames,
      branchNames: Array.from(new Set(u.roles.map((r) => r.branch?.name).filter((n): n is string => !!n))),
      roleAssignments: u.roles.map((r) => ({
        id: r.id,
        roleId: r.roleId,
        roleName: r.role?.name ?? "—",
        branchId: r.branchId,
        branchName: r.branch?.name ?? null,
      })),
    };
  });

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Staff & users"
        description={`${rows.length} staff${branchCount > 0 ? ` across ${branchCount} branch${branchCount === 1 ? "" : "es"}` : ""}`}
        icon={<UsersIcon className="h-5 w-5" />}
      />

      <UsersClient
        users={rows}
        roles={roles}
        branches={branches}
        canManage={canManage}
        canAddEmployee={canAddEmployee && payrollEnabled}
        unlinkedEmployees={unlinkedEmployees}
      />
    </main>
  );
}
