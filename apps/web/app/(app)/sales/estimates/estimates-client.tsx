"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { createEstimateAction, setEstimateStatusAction } from "./actions";

interface Estimate {
  id: string;
  description: string;
  amount: string;
  status: "draft" | "approved" | "rejected";
  customer: { name: string } | null;
}

export function EstimatesClient({
  estimates,
  customers,
  canManage,
}: {
  estimates: Estimate[];
  customers: { id: string; label: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(createEstimateAction, undefined);
  useActionToast(state, pending, "Estimate created.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  function handleStatus(id: string, status: "approved" | "rejected") {
    startTransition(async () => {
      const result = await setEstimateStatusAction(id, status);
      toast(result.error ?? "Estimate updated.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Create an estimate</h3>
          <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
              <Label htmlFor="description">Description</Label>
              <Input id="description" name="description" placeholder="e.g. Front bumper repair & painting" required />
            </div>
            <div>
              <Label htmlFor="amount">Amount</Label>
              <Input id="amount" name="amount" type="number" step="0.01" min="0" required />
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-3 sm:w-fit">
              {pending ? "Saving..." : "Create estimate"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Customer</th>
              <th className="px-4 py-2.5">Description</th>
              <th className="px-4 py-2.5 text-right">Amount</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {estimates.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  No estimates yet.
                </td>
              </tr>
            )}
            {estimates.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2.5">{e.customer?.name ?? "—"}</td>
                <td className="px-4 py-2.5">{e.description}</td>
                <td className="px-4 py-2.5 text-right">{Number(e.amount).toFixed(2)}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={e.status === "draft" ? "sky" : e.status === "approved" ? "accent" : "slate"}>
                    {e.status}
                  </Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  {canManage && e.status === "draft" && (
                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => handleStatus(e.id, "approved")}
                        className="text-xs font-medium text-brand-700 hover:underline"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatus(e.id, "rejected")}
                        className="text-xs font-medium text-slate-500 hover:underline"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
