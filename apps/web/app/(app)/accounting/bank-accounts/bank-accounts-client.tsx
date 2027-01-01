"use client";

import { useState, useTransition } from "react";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { Button } from "@erp/ui/button";
import { Sheet } from "@erp/ui/sheet";
import { useToast } from "@erp/ui/toast";
import { PlusIcon, BuildingIcon } from "@/components/icons";
import { BankAccountForm } from "./bank-account-form";
import { setBankAccountActiveAction } from "./actions";

export interface BankAccountRow {
  id: string;
  accountType: "bank" | "cash";
  name: string;
  bankName: string | null;
  branchName: string | null;
  accountNumber: string | null;
  openingBalance: string;
  isActive: boolean;
  ledgerAccountCode: string;
  dedicatedBranchName: string | null;
}

export function BankAccountsClient({
  accounts,
  branches,
  canManage,
}: {
  accounts: BankAccountRow[];
  branches: { id: string; name: string }[];
  canManage: boolean;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const toast = useToast();
  const [, startTransition] = useTransition();

  function handleToggleActive(id: string, isActive: boolean) {
    startTransition(async () => {
      const result = await setBankAccountActiveAction(id, isActive);
      toast(result.error ?? "Bank account updated.", result.error ? "error" : "success");
    });
  }

  return (
    <>
      {canManage && (
        <div className="mb-6 flex justify-end">
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
            <PlusIcon className="h-4 w-4" />
            Add bank account
          </Button>
        </div>
      )}

      {accounts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BuildingIcon className="h-5 w-5" />}
            title="No bank accounts yet."
            description="Add your bank and cash accounts so reconciliation and payments can pick them by name."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr_0.7fr_1fr_0.8fr] px-5 py-3 text-xs font-bold uppercase tracking-wide text-slate-400">
            <span>Account</span>
            <span>Bank</span>
            <span>Account no.</span>
            <span>Branch</span>
            <span>GL code</span>
            <span className="text-right">Opening balance</span>
            <span className="text-right">Status</span>
          </div>
          {accounts.map((a) => (
            <div
              key={a.id}
              className="grid grid-cols-[1.3fr_1fr_1fr_1fr_0.7fr_1fr_0.8fr] items-center border-t border-slate-100 px-5 py-3 text-sm transition-colors hover:bg-slate-50/70"
            >
              <span className="font-medium text-slate-900">
                {a.name}
                <span className="ml-2 text-xs font-normal text-slate-400">{a.accountType === "cash" ? "Cash" : "Bank"}</span>
              </span>
              <span className="text-slate-500">{[a.bankName, a.branchName].filter(Boolean).join(" — ") || "—"}</span>
              <span className="text-slate-500">{a.accountNumber ?? "—"}</span>
              <span className="text-slate-500">{a.dedicatedBranchName ?? <span className="text-xs text-slate-400">Shared — all branches</span>}</span>
              <span className="text-slate-500">{a.ledgerAccountCode}</span>
              <span className="text-right font-medium text-slate-900">{Number(a.openingBalance).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              <span className="flex items-center justify-end gap-2">
                <Badge tone={a.isActive ? "accent" : "slate"}>{a.isActive ? "Active" : "Inactive"}</Badge>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleToggleActive(a.id, !a.isActive)}
                    className="text-xs font-medium text-brand-700 hover:underline"
                  >
                    {a.isActive ? "Deactivate" : "Activate"}
                  </button>
                )}
              </span>
            </div>
          ))}
        </Card>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New bank account"
        description="A named bank or cash account, posting to its own sub-account of the chart of accounts."
        icon={<BuildingIcon className="h-4 w-4" />}
      >
        <BankAccountForm branches={branches} onDone={() => setCreateOpen(false)} />
      </Sheet>
    </>
  );
}
