"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Label, Select } from "@erp/ui/input";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { addUserRoleAction, removeUserRoleAction } from "./actions";

export interface RoleAssignment {
  id: string;
  roleId: string;
  roleName: string;
  branchId: string | null;
  branchName: string | null;
}

export function ManageRolesSheetBody({
  userId,
  userName,
  assignments,
  roles,
  branches,
}: {
  userId: string;
  userName: string;
  assignments: RoleAssignment[];
  roles: { id: string; name: string }[];
  branches: { id: string; name: string }[];
}) {
  const addAction = addUserRoleAction.bind(null, userId);
  const [state, formAction, pending] = useActionState(addAction, undefined);
  useActionToast(state, pending, "Role added.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  function handleRemove(userRoleId: string) {
    startTransition(async () => {
      const result = await removeUserRoleAction(userId, userRoleId);
      toast(result.error ?? "Role removed.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="flex h-full flex-col gap-5 p-5">
      <p className="text-sm text-slate-600">
        {userName} can hold more than one role, each applying tenant-wide or scoped to a single branch — e.g. Cashier @
        Puttalam and a separate Cashier @ Kurunegala, or one Accountant with no branch set to cover every branch.
      </p>

      <div className="flex flex-col gap-2">
        {assignments.length === 0 && <p className="text-sm text-slate-400">No roles assigned yet.</p>}
        {assignments.map((a) => (
          <div key={a.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
            <div className="flex items-center gap-2">
              <Badge tone="brand">{a.roleName}</Badge>
              <span className="text-xs text-slate-500">{a.branchName ?? "All branches"}</span>
            </div>
            {assignments.length > 1 && (
              <button
                type="button"
                onClick={() => handleRemove(a.id)}
                className="text-xs font-medium text-danger-600 hover:underline"
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>

      <form action={formAction} className="flex flex-col gap-3 border-t border-slate-100 pt-4">
        <h4 className="text-sm font-bold text-slate-900">Add a role</h4>
        <div>
          <Label htmlFor="roleId">Role</Label>
          <Select id="roleId" name="roleId" required defaultValue="">
            <option value="" disabled>
              Select role
            </option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="branchId">Branch (optional)</Label>
          <Select id="branchId" name="branchId" defaultValue="">
            <option value="">— All branches —</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" disabled={pending} className="w-fit">
          {pending ? "Adding..." : "Add role"}
        </Button>
      </form>
    </div>
  );
}
