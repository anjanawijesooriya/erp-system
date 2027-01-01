"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { formatQty } from "@erp/ui/format";
import { createReturnableDepositAction, returnDepositAction } from "./actions";

interface Deposit {
  id: string;
  itemName: string;
  quantity: string;
  depositAmount: string;
  status: "active" | "returned";
  issuedAt: string | Date;
  customer: { name: string } | null;
}

export function DepositsClient({
  deposits,
  customers,
  branches,
  canManage,
}: {
  deposits: Deposit[];
  customers: { id: string; label: string }[];
  branches: { id: string; name: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(createReturnableDepositAction, undefined);
  useActionToast(state, pending, "Deposit recorded.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  function handleReturn(depositId: string) {
    startTransition(async () => {
      const result = await returnDepositAction(depositId);
      toast(result.error ?? "Marked as returned.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5 print:hidden">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Issue a new deposit</h3>
          <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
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
            {branches.length > 0 && (
              <div>
                <Label htmlFor="branchId">Branch (optional)</Label>
                <Select id="branchId" name="branchId" defaultValue="">
                  <option value="">Not tied to a specific branch</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div>
              <Label htmlFor="itemName">Item</Label>
              <Input id="itemName" name="itemName" placeholder="e.g. Gas cylinder 12.5kg" required />
            </div>
            <div>
              <Label htmlFor="quantity">Quantity</Label>
              <Input id="quantity" name="quantity" type="number" step="1" min="1" defaultValue="1" required />
            </div>
            <div>
              <Label htmlFor="depositAmount">Deposit amount</Label>
              <Input id="depositAmount" name="depositAmount" type="number" step="0.01" min="0" required />
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-4 sm:w-fit">
              {pending ? "Saving..." : "Record deposit"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Customer</th>
              <th className="px-4 py-2.5">Item</th>
              <th className="px-4 py-2.5 text-right">Qty</th>
              <th className="px-4 py-2.5 text-right">Deposit</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {deposits.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  No deposits recorded yet.
                </td>
              </tr>
            )}
            {deposits.map((d) => (
              <tr key={d.id}>
                <td className="px-4 py-2.5">{d.customer?.name ?? "—"}</td>
                <td className="px-4 py-2.5">{d.itemName}</td>
                <td className="px-4 py-2.5 text-right">{formatQty(d.quantity)}</td>
                <td className="px-4 py-2.5 text-right">{Number(d.depositAmount).toFixed(2)}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={d.status === "active" ? "amber" : "accent"}>{d.status}</Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  {canManage && d.status === "active" && (
                    <button
                      type="button"
                      onClick={() => handleReturn(d.id)}
                      className="text-xs font-medium text-brand-700 hover:underline"
                    >
                      Mark returned
                    </button>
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
