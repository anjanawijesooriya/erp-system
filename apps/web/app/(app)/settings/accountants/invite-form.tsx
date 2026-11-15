"use client";

import { useActionState } from "react";
import { Button } from "@erp/ui/button";
import { Label } from "@erp/ui/input";
import { PlusIcon } from "@/components/icons";
import { inviteAccountantAction } from "./actions";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

export function InviteAccountantForm() {
  const [state, formAction, pending] = useActionState(inviteAccountantAction, undefined);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="col-span-2">
        <Label>Accountant name</Label>
        <input name="name" required className={inputClass} />
      </div>
      <div>
        <Label>Email address</Label>
        <input type="email" name="email" required placeholder="accountant@firm.lk" className={inputClass} />
      </div>
      <div>
        <Label>Access level</Label>
        <select name="accessLevel" defaultValue="view" className={inputClass}>
          <option value="view">View only</option>
          <option value="post">Can post journals &amp; close periods</option>
        </select>
      </div>
      <div className="col-span-2">
        <Label>Temporary password (only used if this is their first company)</Label>
        <input type="password" name="password" minLength={8} required placeholder="At least 8 characters" className={inputClass} />
      </div>
      {state?.error && <p className="col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <div className="col-span-2">
        <Button type="submit" disabled={pending} className="gap-1.5">
          <PlusIcon className="h-4 w-4" />
          {pending ? "Sending..." : "Send invite"}
        </Button>
      </div>
    </form>
  );
}
