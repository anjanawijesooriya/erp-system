"use client";

import { useState, useTransition } from "react";
import { ConfirmDialog } from "@erp/ui/dialog";
import { deactivateChannelAction } from "./actions";

export function DeactivateChannelButton({ channelId }: { channelId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      await deactivateChannelAction(channelId);
      setConfirming(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-xs font-medium text-danger-600 hover:underline"
      >
        Deactivate
      </button>
      <ConfirmDialog
        open={confirming}
        title="Deactivate this sales channel?"
        description="Its webhook will stop accepting new orders."
        confirmLabel="Deactivate"
        variant="destructive"
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
