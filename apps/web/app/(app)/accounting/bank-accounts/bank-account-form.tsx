"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@erp/ui/button";
import { Label } from "@erp/ui/input";
import { FormBody, FormFooter } from "@erp/ui/form";
import { useToast } from "@erp/ui/toast";
import { PlusIcon } from "@/components/icons";
import { createBankAccountAction } from "./actions";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

export function BankAccountForm({
  branches,
  onDone,
}: {
  branches: { id: string; name: string }[];
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(createBankAccountAction, undefined);
  const toast = useToast();
  const wasPending = useRef(false);

  useEffect(() => {
    if (pending) {
      wasPending.current = true;
      return;
    }
    if (!wasPending.current) return;
    wasPending.current = false;

    if (state?.error) {
      toast(state.error, "error");
    } else {
      toast("Bank account added.", "success");
      onDone();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  return (
    <form action={formAction} className="flex h-full flex-col">
      <FormBody>
        <div className="col-span-3">
          <Label>Account type</Label>
          <select name="accountType" required defaultValue="bank" className={inputClass}>
            <option value="bank">Bank</option>
            <option value="cash">Cash</option>
          </select>
        </div>
        <div className="col-span-3">
          <Label>Account name</Label>
          <input name="name" required placeholder="e.g. Commercial Bank — Current A/C" className={inputClass} />
        </div>
        <div>
          <Label>Bank name (optional)</Label>
          <input name="bankName" placeholder="e.g. Commercial Bank" className={inputClass} />
        </div>
        <div>
          <Label>Bank&apos;s branch (optional)</Label>
          <input name="branchName" placeholder="e.g. Anamaduwa" className={inputClass} />
        </div>
        <div>
          <Label>Account number (optional)</Label>
          <input name="accountNumber" placeholder="e.g. 001234567890" className={inputClass} />
        </div>
        <div className="col-span-3">
          <Label>Opening balance</Label>
          <input name="openingBalance" type="number" step="0.01" defaultValue={0} className={inputClass} />
        </div>
        {branches.length > 0 && (
          <div className="col-span-3">
            <Label>Dedicated to branch (optional)</Label>
            <select name="branchId" defaultValue="" className={inputClass}>
              <option value="">— Shared, usable by every branch —</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </FormBody>
      <FormFooter>
        <Button type="submit" disabled={pending} className="gap-1.5">
          <PlusIcon className="h-4 w-4" />
          {pending ? "Saving..." : "Add bank account"}
        </Button>
      </FormFooter>
    </form>
  );
}
