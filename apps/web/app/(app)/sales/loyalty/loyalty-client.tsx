"use client";

import { useActionState } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { recordLoyaltyEntryAction } from "./actions";

interface LoyaltyEntry {
  id: string;
  type: "earn" | "redeem";
  points: number;
  note: string | null;
  createdAt: string | Date;
  customer: { name: string } | null;
}

export function LoyaltyClient({
  entries,
  customers,
  canManage,
}: {
  entries: LoyaltyEntry[];
  customers: { id: string; label: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(recordLoyaltyEntryAction, undefined);
  useActionToast(state, pending, "Loyalty entry recorded.");

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Record a loyalty entry</h3>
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
            <div>
              <Label htmlFor="type">Type</Label>
              <Select id="type" name="type" defaultValue="earn" required>
                <option value="earn">Earn</option>
                <option value="redeem">Redeem</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="points">Points</Label>
              <Input id="points" name="points" type="number" step="1" min="1" required />
            </div>
            <div>
              <Label htmlFor="note">Note (optional)</Label>
              <Input id="note" name="note" placeholder="e.g. Invoice INV1024" />
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-4 sm:w-fit">
              {pending ? "Saving..." : "Record entry"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Customer</th>
              <th className="px-4 py-2.5">Type</th>
              <th className="px-4 py-2.5 text-right">Points</th>
              <th className="px-4 py-2.5">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                  No loyalty activity yet.
                </td>
              </tr>
            )}
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2.5">{e.customer?.name ?? "—"}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={e.type === "earn" ? "accent" : "amber"}>{e.type}</Badge>
                </td>
                <td className="px-4 py-2.5 text-right">{e.type === "earn" ? "+" : "-"}{e.points}</td>
                <td className="px-4 py-2.5 text-slate-500">{e.note ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
