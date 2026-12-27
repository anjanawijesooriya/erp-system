"use client";

import { useActionState } from "react";
import { Button } from "@erp/ui/button";
import { Label } from "@erp/ui/input";
import { FormBody, FormFooter } from "@erp/ui/form";
import { PlusIcon } from "@/components/icons";
import { useActionToast } from "@/lib/use-action-toast";
import { createBranchAction } from "./actions";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

export function BranchForm() {
  const [state, formAction, pending] = useActionState(createBranchAction, undefined);
  useActionToast(state, pending, "Branch added.");

  return (
    <form action={formAction} className="flex h-full flex-col">
      <FormBody>
        <div>
          <Label>Name</Label>
          <input name="name" required placeholder="Puttalam Branch" className={inputClass} />
        </div>
        <div>
          <Label>Code</Label>
          <input name="code" required placeholder="PUT" className={inputClass} />
        </div>
        <div>
          <Label>Address (optional)</Label>
          <input name="address" className={inputClass} />
        </div>
      </FormBody>
      <FormFooter>
        <Button type="submit" disabled={pending} className="gap-1.5">
          <PlusIcon className="h-4 w-4" />
          {pending ? "Saving..." : "Add branch"}
        </Button>
      </FormFooter>
    </form>
  );
}
