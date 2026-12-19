"use client";

import { useTransition } from "react";
import { reactivateChannelAction } from "./actions";

export function ReactivateChannelButton({ channelId }: { channelId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => reactivateChannelAction(channelId))}
      className="h-9 rounded-lg border border-brand-300 bg-brand-50 px-3 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-100 disabled:opacity-50"
    >
      {pending ? "Reactivating..." : "Reactivate channel"}
    </button>
  );
}
