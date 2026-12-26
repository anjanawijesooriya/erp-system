"use client";

import { useActionState } from "react";
import { Button } from "@erp/ui/button";
import { Card } from "@erp/ui/card";
import { setValuationMethodAction } from "./actions";

const METHODS = [
  { value: "weighted_average", label: "Weighted average", description: "Each unit is costed at the running average cost of everything bought in so far — smooths out price swings." },
  { value: "latest_cost", label: "Latest cost", description: "Every unit on hand is costed at the most recent purchase price for that item — reflects current replacement cost." },
] as const;

export function ValuationMethodForm({ currentMethod, currentTotalValue }: { currentMethod: string; currentTotalValue: string }) {
  const [state, formAction, pending] = useActionState(setValuationMethodAction, undefined);

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div>
        <p className="text-xs font-medium text-slate-500">Current stock value on hand</p>
        <p className="text-2xl font-semibold text-slate-900">{Number(currentTotalValue).toLocaleString()}</p>
      </div>
      <form action={formAction} className="flex flex-col gap-3">
        {METHODS.map((m) => (
          <label
            key={m.value}
            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${currentMethod === m.value ? "border-brand-500 bg-brand-50/50" : "border-slate-200 hover:bg-slate-50"}`}
          >
            <input type="radio" name="method" value={m.value} defaultChecked={currentMethod === m.value} className="mt-1 h-4 w-4" />
            <span>
              <span className="block text-sm font-semibold text-slate-900">{m.label}</span>
              <span className="block text-xs text-slate-500">{m.description}</span>
            </span>
          </label>
        ))}
        {state?.error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? "Saving..." : "Save"}
        </Button>
      </form>
    </Card>
  );
}
