"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import {
  approveSparePartRequestAction,
  createSparePartRequestAction,
  issueSparePartRequestAction,
  rejectSparePartRequestAction,
} from "./actions";

interface SparePartRequest {
  id: string;
  requestedQty: string;
  status: "pending" | "approved" | "rejected" | "issued";
  note: string | null;
  serviceJob: { itemDescription: string } | null;
  productVariant: { name: string } | null;
  technician: { name: string } | null;
}

const STATUS_TONE: Record<SparePartRequest["status"], "sky" | "accent" | "slate" | "amber"> = {
  pending: "sky",
  approved: "amber",
  rejected: "slate",
  issued: "accent",
};

export function SparePartRequestsClient({
  requests,
  jobs,
  warehouses,
  variants,
  technicians,
  canRequest,
  canApprove,
}: {
  requests: SparePartRequest[];
  jobs: { id: string; label: string }[];
  warehouses: { id: string; name: string }[];
  variants: { id: string; label: string }[];
  technicians: { id: string; label: string }[];
  canRequest: boolean;
  canApprove: boolean;
}) {
  const [state, formAction, pending] = useActionState(createSparePartRequestAction, undefined);
  useActionToast(state, pending, "Request created.");
  const toast = useToast();
  const [, startTransition] = useTransition();
  const [tab, setTab] = useState<"pending" | "approved" | "issued">("pending");
  const [issuePrices, setIssuePrices] = useState<Record<string, string>>({});

  function handleApprove(id: string) {
    startTransition(async () => {
      const result = await approveSparePartRequestAction(id);
      toast(result.error ?? "Request approved.", result.error ? "error" : "success");
    });
  }

  function handleReject(id: string) {
    startTransition(async () => {
      const result = await rejectSparePartRequestAction(id);
      toast(result.error ?? "Request rejected.", result.error ? "error" : "success");
    });
  }

  function handleIssue(id: string) {
    const unitPrice = Number(issuePrices[id] ?? 0);
    startTransition(async () => {
      const result = await issueSparePartRequestAction(id, unitPrice);
      toast(result.error ?? "Part issued and charged to the job.", result.error ? "error" : "success");
    });
  }

  const filtered = requests.filter((r) =>
    tab === "pending" ? r.status === "pending" : tab === "approved" ? r.status === "approved" : r.status === "issued",
  );

  return (
    <div className="flex flex-col gap-6">
      {canRequest && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Request a spare part</h3>
          <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="serviceJobId">Service job</Label>
              <Select id="serviceJobId" name="serviceJobId" required defaultValue="">
                <option value="" disabled>
                  Select job
                </option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="productVariantId">Spare part</Label>
              <Select id="productVariantId" name="productVariantId" required defaultValue="">
                <option value="" disabled>
                  Select part
                </option>
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="warehouseId">Warehouse</Label>
              <Select id="warehouseId" name="warehouseId" required defaultValue="">
                <option value="" disabled>
                  Select warehouse
                </option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="requestedQty">Qty</Label>
              <Input id="requestedQty" name="requestedQty" type="number" step="0.01" defaultValue="1" required />
            </div>
            <div>
              <Label htmlFor="technicianUserId">Technician (optional)</Label>
              <Select id="technicianUserId" name="technicianUserId" defaultValue="">
                <option value="">—</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="note">Note (optional)</Label>
              <Input id="note" name="note" />
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-3 sm:w-fit">
              {pending ? "Saving..." : "Request part"}
            </Button>
          </form>
        </Card>
      )}

      <div className="flex gap-1 border-b border-slate-200">
        {(["pending", "approved", "issued"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium capitalize transition-colors ${
              tab === t ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {t} ({requests.filter((r) => r.status === t).length})
          </button>
        ))}
      </div>

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Service job</th>
              <th className="px-4 py-2.5">Spare part</th>
              <th className="px-4 py-2.5 text-right">Qty</th>
              <th className="px-4 py-2.5">Technician</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  No {tab} requests.
                </td>
              </tr>
            )}
            {filtered.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5">{r.serviceJob?.itemDescription ?? "—"}</td>
                <td className="px-4 py-2.5">{r.productVariant?.name ?? "—"}</td>
                <td className="px-4 py-2.5 text-right">{Number(r.requestedQty).toLocaleString()}</td>
                <td className="px-4 py-2.5">{r.technician?.name ?? "—"}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  {canApprove && r.status === "pending" && (
                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => handleApprove(r.id)}
                        className="text-xs font-medium text-brand-700 hover:underline"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReject(r.id)}
                        className="text-xs font-medium text-slate-500 hover:underline"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  {canApprove && r.status === "approved" && (
                    <div className="flex items-center justify-end gap-2">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Unit price"
                        value={issuePrices[r.id] ?? ""}
                        onChange={(e) => setIssuePrices((prev) => ({ ...prev, [r.id]: e.target.value }))}
                        className="w-24 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleIssue(r.id)}
                        className="text-xs font-medium text-brand-700 hover:underline"
                      >
                        Issue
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
