"use client";

import { useActionState } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { useActionToast } from "@/lib/use-action-toast";
import { createMultiOptionQuoteAction } from "./actions";

interface QuoteOption {
  id: string;
  label: string;
  price: string;
  description: string | null;
}

interface Quote {
  id: string;
  title: string;
  customer: { name: string } | null;
  options: QuoteOption[];
}

const OPTION_ROWS = [0, 1, 2, 3];

export function MultiOptionQuotesClient({
  quotes,
  customers,
  canManage,
}: {
  quotes: Quote[];
  customers: { id: string; label: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(createMultiOptionQuoteAction, undefined);
  useActionToast(state, pending, "Quote created.");

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Create a multi-option quote</h3>
          <form action={formAction} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="customerId">Customer</Label>
                <Select id="customerId" name="customerId" required defaultValue="">
                  <option value="" disabled>
                    Select customer
                  </option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="title">Title</Label>
                <Input id="title" name="title" placeholder="e.g. Kitchen renovation packages" required />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Options (fill in at least 2)
              </p>
              {OPTION_ROWS.map((i) => (
                <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Input name={`optionLabel-${i}`} placeholder={`Option ${i + 1} label — e.g. Basic`} />
                  <Input name={`optionPrice-${i}`} type="number" step="0.01" min="0" placeholder="Price" />
                  <Input name={`optionDescription-${i}`} placeholder="Description (optional)" />
                </div>
              ))}
            </div>

            <Button type="submit" disabled={pending} className="w-fit">
              {pending ? "Saving..." : "Create quote"}
            </Button>
          </form>
        </Card>
      )}

      <div className="flex flex-col gap-4">
        {quotes.length === 0 && <p className="text-center text-sm text-slate-400">No multi-option quotes yet.</p>}
        {quotes.map((q) => (
          <Card key={q.id} className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">{q.title}</h4>
              <span className="text-xs text-slate-500">{q.customer?.name ?? "—"}</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {q.options.map((o) => (
                <div key={o.id} className="rounded-lg border border-slate-200 p-3">
                  <p className="text-sm font-semibold text-slate-900">{o.label}</p>
                  <p className="text-lg font-bold text-brand-700">{Number(o.price).toFixed(2)}</p>
                  {o.description && <p className="mt-1 text-xs text-slate-500">{o.description}</p>}
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
