"use client";

import { useState, useTransition } from "react";
import { ConfirmDialog } from "@erp/ui/dialog";
import { deactivateUserAction, reactivateUserAction, deleteUserAction } from "./actions";

export function DeactivateButton({ userId, isActive }: { userId: string; isActive: boolean }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleDelete() {
    setError(null);
    setDeleting(true);
    startTransition(async () => {
      const result = await deleteUserAction(userId);
      setDeleting(false);
      setConfirming(false);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex items-center justify-end gap-3">
      {error && <span className="max-w-[220px] text-right text-xs text-danger-600">{error}</span>}
      <button
        type="button"
        disabled={pending}
        onClick={(e) => {
          e.stopPropagation();
          startTransition(() => (isActive ? deactivateUserAction(userId) : reactivateUserAction(userId)));
        }}
        className={`text-xs font-medium hover:underline ${isActive ? "text-danger-600" : "text-brand-700"}`}
      >
        {pending ? "..." : isActive ? "Deactivate" : "Reactivate"}
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setError(null);
          setConfirming(true);
        }}
        className="text-xs font-medium text-slate-400 hover:text-danger-600 hover:underline"
      >
        Delete
      </button>

      <ConfirmDialog
        open={confirming}
        title="Delete this staff member?"
        description="This permanently removes their account and sign-in access. This can't be undone."
        confirmLabel="Delete permanently"
        variant="destructive"
        pending={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
