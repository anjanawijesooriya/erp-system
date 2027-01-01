"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { issueGiftVoucherAction, redeemGiftVoucherAction } from "./actions";

interface Voucher {
  id: string;
  code: string;
  initialAmount: string;
  balance: string;
  status: "active" | "redeemed" | "expired";
  issuedToCustomer: { name: string } | null;
}

export function GiftVouchersClient({
  vouchers,
  customers,
  branches,
  canManage,
}: {
  vouchers: Voucher[];
  customers: { id: string; label: string }[];
  branches: { id: string; name: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(issueGiftVoucherAction, undefined);
  useActionToast(state, pending, "Voucher issued.");
  const toast = useToast();
  const [, startTransition] = useTransition();
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [redeemAmount, setRedeemAmount] = useState("");

  function startRedeem(id: string, balance: number) {
    setRedeemingId(id);
    setRedeemAmount(balance.toFixed(2));
  }

  function confirmRedeem(id: string) {
    const amount = Number(redeemAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast("Enter a valid amount.", "error");
      return;
    }
    startTransition(async () => {
      const result = await redeemGiftVoucherAction(id, amount);
      toast(result.error ?? "Voucher redeemed.", result.error ? "error" : "success");
      setRedeemingId(null);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Issue a voucher</h3>
          <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="code">Voucher code</Label>
              <Input id="code" name="code" placeholder="e.g. GIFT-1024" required />
            </div>
            <div>
              <Label htmlFor="amount">Amount</Label>
              <Input id="amount" name="amount" type="number" step="0.01" min="0" required />
            </div>
            <div>
              <Label htmlFor="branchId">Branch</Label>
              <Select id="branchId" name="branchId" required defaultValue="">
                <option value="" disabled>
                  Select branch
                </option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="method">Paid via</Label>
              <Select id="method" name="method" required defaultValue="cash">
                <option value="cash">Cash</option>
                <option value="bank">Bank</option>
                <option value="cheque">Cheque</option>
                <option value="card">Card</option>
                <option value="online">Online</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="issuedToCustomerId">Customer (optional)</Label>
              <Select id="issuedToCustomerId" name="issuedToCustomerId" defaultValue="">
                <option value="">Not assigned</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-4 sm:w-fit">
              {pending ? "Saving..." : "Issue voucher"}
            </Button>
            <p className="sm:col-span-4 text-xs text-slate-500">
              Debits the account for how it was paid and credits Gift Vouchers Payable. Redeem it against a sale from
              the POS checkout screen; the &quot;Redeem&quot; button below is a manual balance adjustment only
              (no accounting entry) for usage already recorded elsewhere.
            </p>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Code</th>
              <th className="px-4 py-2.5">Customer</th>
              <th className="px-4 py-2.5 text-right">Initial</th>
              <th className="px-4 py-2.5 text-right">Balance</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {vouchers.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  No vouchers issued yet.
                </td>
              </tr>
            )}
            {vouchers.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-2.5 font-mono text-xs">{v.code}</td>
                <td className="px-4 py-2.5">{v.issuedToCustomer?.name ?? "—"}</td>
                <td className="px-4 py-2.5 text-right">{Number(v.initialAmount).toFixed(2)}</td>
                <td className="px-4 py-2.5 text-right">{Number(v.balance).toFixed(2)}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={v.status === "active" ? "accent" : "slate"}>{v.status}</Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  {canManage && v.status === "active" && redeemingId === v.id && (
                    <div className="flex items-center justify-end gap-1.5">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max={v.balance}
                        value={redeemAmount}
                        onChange={(e) => setRedeemAmount(e.target.value)}
                        className="h-7 w-24 px-2 py-1 text-xs"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => confirmRedeem(v.id)}
                        className="text-xs font-medium text-brand-700 hover:underline"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setRedeemingId(null)}
                        className="text-xs font-medium text-slate-500 hover:underline"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                  {canManage && v.status === "active" && redeemingId !== v.id && (
                    <button
                      type="button"
                      onClick={() => startRedeem(v.id, Number(v.balance))}
                      className="text-xs font-medium text-brand-700 hover:underline"
                    >
                      Redeem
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
