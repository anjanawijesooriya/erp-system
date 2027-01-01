"use client";

import { useState, useTransition } from "react";
import { ConfirmDialog } from "@erp/ui/dialog";
import { RowMenu, type RowMenuItem } from "@erp/ui/row-menu";
import { useToast } from "@erp/ui/toast";
import { deactivateUserAction, reactivateUserAction, deleteUserAction } from "./actions";
import { unlinkEmployeeFromUserAction } from "../hr/employees/actions";

export function UserRowMenu({
  userId,
  userName,
  isActive,
  canManage,
  canAddEmployee,
  isPayrollEligible,
  isEmployee,
  linkedEmployeeId,
  onAddToPayroll,
  onManageRoles,
}: {
  userId: string;
  userName: string;
  isActive: boolean;
  canManage: boolean;
  canAddEmployee: boolean;
  isPayrollEligible: boolean;
  isEmployee: boolean;
  linkedEmployeeId: string | null;
  onAddToPayroll: () => void;
  onManageRoles?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const toast = useToast();

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteUserAction(userId);
      setConfirming(false);
      if (result.error) toast(result.error, "error");
    });
  }

  const items: RowMenuItem[] = [];
  if (canAddEmployee && isPayrollEligible && !isEmployee) {
    items.push({ label: "Add to payroll", onClick: onAddToPayroll });
  }
  if (canAddEmployee && isEmployee && linkedEmployeeId) {
    items.push({
      label: "Remove from payroll",
      onClick: () =>
        startTransition(async () => {
          const result = await unlinkEmployeeFromUserAction(linkedEmployeeId);
          if (result?.error) toast(result.error, "error");
          else toast("Removed from payroll. The employee record is kept in HR.", "success");
        }),
    });
  }
  if (canManage && onManageRoles) {
    items.push({ label: "Manage roles", onClick: onManageRoles });
  }
  if (canManage) {
    items.push({
      label: isActive ? "Deactivate" : "Reactivate",
      onClick: () => startTransition(() => (isActive ? deactivateUserAction(userId) : reactivateUserAction(userId))),
    });
    items.push({ label: "Delete", tone: "danger", onClick: () => setConfirming(true) });
  }

  return (
    <>
      <RowMenu items={items} />
      <ConfirmDialog
        open={confirming}
        title={`Delete ${userName}?`}
        description="This permanently removes their account and sign-in access. This can't be undone."
        confirmLabel="Delete permanently"
        variant="destructive"
        pending={pending}
        onConfirm={handleDelete}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
