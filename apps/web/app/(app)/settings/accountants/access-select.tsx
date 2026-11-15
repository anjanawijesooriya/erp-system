"use client";

import { useTransition } from "react";
import { useToast } from "@erp/ui/toast";
import { updateAccountantAccessAction } from "./actions";

export function AccountantAccessSelect({ accountantId, canPostJournals }: { accountantId: string; canPostJournals: boolean }) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = e.target.value === "post";
    startTransition(async () => {
      try {
        await updateAccountantAccessAction(accountantId, next);
        toast("Access level updated.", "success");
      } catch (err) {
        toast(err instanceof Error ? err.message : "Could not update access.", "error");
      }
    });
  }

  return (
    <select
      defaultValue={canPostJournals ? "post" : "view"}
      onChange={onChange}
      disabled={pending}
      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
    >
      <option value="view">View only</option>
      <option value="post">Can post journals</option>
    </select>
  );
}
