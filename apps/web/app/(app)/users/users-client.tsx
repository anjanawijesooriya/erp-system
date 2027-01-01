"use client";

import { useMemo, useState, useTransition } from "react";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge, type BadgeTone } from "@erp/ui/badge";
import { Button } from "@erp/ui/button";
import { Pagination } from "@erp/ui/pagination";
import { Sheet } from "@erp/ui/sheet";
import { useToast } from "@erp/ui/toast";
import { DataTable, type DataTableColumn } from "@erp/ui/data-table";
import { PlusIcon, UsersIcon, SearchIcon } from "@/components/icons";
import { EmployeeForm } from "../hr/employees/employee-form";
import { linkEmployeeToUserAction } from "../hr/employees/actions";
import { InviteUserForm } from "./invite-form";
import { UserRowMenu } from "./deactivate-button";
import { ManageRolesSheetBody, type RoleAssignment } from "./manage-roles-sheet";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  isEmployee: boolean;
  linkedEmployeeId: string | null;
  isPayrollEligible: boolean;
  roleNames: string[];
  branchNames: string[];
  roleAssignments: RoleAssignment[];
}

interface UnlinkedEmployee {
  id: string;
  label: string;
}

function AddEmployeeSheetBody({
  user,
  branches,
  unlinkedEmployees,
  onDone,
}: {
  user: UserRow;
  branches: { id: string; name: string }[];
  unlinkedEmployees: UnlinkedEmployee[];
  onDone: () => void;
}) {
  const [mode, setMode] = useState<"choose" | "create">(unlinkedEmployees.length > 0 ? "choose" : "create");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  if (mode === "create") {
    return (
      <>
        {unlinkedEmployees.length > 0 && (
          <button
            type="button"
            onClick={() => setMode("choose")}
            className="mx-5 mt-4 w-fit text-xs font-medium text-brand-700 hover:underline"
          >
            ← Link to an existing employee record instead
          </button>
        )}
        <EmployeeForm branches={branches} initialName={user.name} initialLinkedUserId={user.id} onDone={onDone} />
      </>
    );
  }

  function handleLink() {
    if (!selectedEmployeeId) return;
    startTransition(async () => {
      const result = await linkEmployeeToUserAction(selectedEmployeeId, user.id);
      if (result?.error) {
        toast(result.error, "error");
      } else {
        toast("Linked to the existing employee record.", "success");
        onDone();
      }
    });
  }

  return (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-600">
          If {user.name} already has an employee record in HR (added before they had a login), link to it instead of
          creating a duplicate.
        </p>
        <select
          value={selectedEmployeeId}
          onChange={(e) => setSelectedEmployeeId(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          <option value="">Select an existing employee…</option>
          {unlinkedEmployees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label}
            </option>
          ))}
        </select>
        <Button onClick={handleLink} disabled={!selectedEmployeeId || pending} className="w-fit">
          {pending ? "Linking..." : "Link to this employee"}
        </Button>
      </div>
      <button type="button" onClick={() => setMode("create")} className="w-fit text-xs font-medium text-brand-700 hover:underline">
        None of these — create a new employee record →
      </button>
    </div>
  );
}

const ROLE_TONES: BadgeTone[] = ["brand", "amber", "sky", "violet", "accent", "rose"];

function toneForRole(name: string): BadgeTone {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return ROLE_TONES[hash % ROLE_TONES.length]!;
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0]![0] + parts[1]![0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const AVATAR_TONES = ["bg-brand-700", "bg-success-600", "bg-warning-600", "bg-info-600", "bg-slate-500", "bg-danger-600"];

function avatarToneFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

const PAGE_SIZE = 8;

export function UsersClient({
  users,
  roles,
  branches,
  canManage,
  canAddEmployee,
  unlinkedEmployees,
}: {
  users: UserRow[];
  roles: { id: string; name: string }[];
  branches: { id: string; name: string }[];
  canManage: boolean;
  canAddEmployee: boolean;
  unlinkedEmployees: UnlinkedEmployee[];
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [addEmployeeFor, setAddEmployeeFor] = useState<UserRow | null>(null);
  const [manageRolesForId, setManageRolesForId] = useState<string | null>(null);
  const manageRolesFor = manageRolesForId ? (users.find((u) => u.id === manageRolesForId) ?? null) : null;
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);

  const allRoleNames = useMemo(() => Array.from(new Set(users.flatMap((u) => u.roleNames))).sort(), [users]);

  const filtered = users.filter((u) => {
    if (roleFilter && !u.roleNames.includes(roleFilter)) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageSafe = Math.min(page, totalPages);
  const pageRows = filtered.slice((pageSafe - 1) * PAGE_SIZE, pageSafe * PAGE_SIZE);

  function updateFilter(fn: () => void) {
    fn();
    setPage(1);
  }

  const columns: DataTableColumn<UserRow>[] = [
    {
      key: "name",
      header: "Staff",
      render: (u) => (
        <div className="flex items-center gap-2.5">
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${avatarToneFor(u.id)}`}>
            {initialsOf(u.name)}
          </span>
          <div className="min-w-0">
            <div className="font-semibold text-slate-900">{u.name}</div>
            <div className="truncate text-xs text-slate-400">{u.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: "branches",
      header: "Branch access",
      hideBelow: "lg",
      render: (u) => <span className="text-slate-600">{u.branchNames.length === 0 ? "All branches" : u.branchNames.join(", ")}</span>,
    },
    {
      key: "role",
      header: "Role",
      render: (u) => (
        <div className="flex flex-wrap gap-1.5">
          {u.roleNames.length === 0 ? (
            <span className="text-slate-400">—</span>
          ) : (
            u.roleNames.map((r) => (
              <Badge key={r} tone={toneForRole(r)}>
                {r}
              </Badge>
            ))
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      hideBelow: "sm",
      render: (u) => <Badge tone={u.isActive ? "accent" : "slate"}>{u.isActive ? "Active" : "Suspended"}</Badge>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      className: "whitespace-nowrap",
      render: (u) => (
        <UserRowMenu
          userId={u.id}
          userName={u.name}
          isActive={u.isActive}
          canManage={canManage}
          canAddEmployee={canAddEmployee}
          isPayrollEligible={u.isPayrollEligible}
          isEmployee={u.isEmployee}
          linkedEmployeeId={u.linkedEmployeeId}
          onAddToPayroll={() => setAddEmployeeFor(u)}
          onManageRoles={() => setManageRolesForId(u.id)}
        />
      ),
    },
  ];

  return (
    <>
      {canManage && roles.length > 0 && (
        <div className="mb-6 flex justify-end">
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
            <PlusIcon className="h-4 w-4" />
            Add staff
          </Button>
        </div>
      )}

      <Card className="mb-4 flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[240px] flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => updateFilter(() => setSearch(e.target.value))}
            placeholder="Search by name or email…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => updateFilter(() => setRoleFilter(e.target.value))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          <option value="">All roles</option>
          {allRoleNames.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </Card>

      {users.length === 0 ? (
        <Card>
          <EmptyState icon={<UsersIcon className="h-5 w-5" />} title="No staff yet." description="Add your team to give them sign-in access." />
        </Card>
      ) : (
        <DataTable
          columns={columns}
          rows={pageRows}
          rowKey={(u) => u.id}
          emptyIcon={<SearchIcon className="h-5 w-5" />}
          emptyTitle="No matching staff."
          emptyDescription="Try a different search or filter."
          footer={
            <Pagination
              page={pageSafe}
              totalPages={totalPages}
              onChange={setPage}
              summary={`Showing ${(pageSafe - 1) * PAGE_SIZE + 1}–${Math.min(pageSafe * PAGE_SIZE, filtered.length)} of ${filtered.length}`}
            />
          }
        />
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add staff member"
        description="Create a new user account with specific branch access."
        icon={<UsersIcon className="h-4 w-4" />}
      >
        <InviteUserForm roles={roles} branches={branches} onDone={() => setCreateOpen(false)} />
      </Sheet>

      <Sheet
        open={!!addEmployeeFor}
        onClose={() => setAddEmployeeFor(null)}
        title="Add as payroll employee"
        description={`Set up ${addEmployeeFor?.name ?? "this staff member"} for payroll — salary, EPF/ETF and banking.`}
        icon={<UsersIcon className="h-4 w-4" />}
      >
        {addEmployeeFor && (
          <AddEmployeeSheetBody
            user={addEmployeeFor}
            branches={branches}
            unlinkedEmployees={unlinkedEmployees}
            onDone={() => setAddEmployeeFor(null)}
          />
        )}
      </Sheet>

      <Sheet
        open={!!manageRolesFor}
        onClose={() => setManageRolesForId(null)}
        title="Manage roles"
        description={manageRolesFor ? `${manageRolesFor.name}'s role and branch assignments.` : undefined}
        icon={<UsersIcon className="h-4 w-4" />}
      >
        {manageRolesFor && (
          <ManageRolesSheetBody
            userId={manageRolesFor.id}
            userName={manageRolesFor.name}
            assignments={manageRolesFor.roleAssignments}
            roles={roles}
            branches={branches}
          />
        )}
      </Sheet>
    </>
  );
}
