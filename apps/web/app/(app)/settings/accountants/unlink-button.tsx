"use client";

import { useState, useTransition } from "react";
import { ConfirmDialog } from "@erp/ui/dialog";
import { unlinkAccountantAction } from "./actions";

export function UnlinkAccountantButton({ accountantId }: { accountantId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      await unlinkAccountantAction(accountantId);
      setConfirming(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="h-[30px] rounded-lg border border-danger-200 bg-white px-3 text-xs font-semibold text-danger-600 transition-colors hover:bg-danger-50"
      >
        Unlink
      </button>
      <ConfirmDialog
        open={confirming}
        title="Remove this accountant's access?"
        description="They'll no longer be able to view this company's books."
        confirmLabel="Unlink"
        variant="destructive"
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
