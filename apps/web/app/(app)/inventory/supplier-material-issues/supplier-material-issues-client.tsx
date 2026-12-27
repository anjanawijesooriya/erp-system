"use client";

import { Fragment, useActionState, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import {
  addSupplierMaterialIssueLineAction,
  createSupplierMaterialIssueAction,
  setSupplierMaterialIssueStatusAction,
} from "./actions";

interface SupplierMaterialIssueLine {
  id: string;
  qty: string;
  unitCost: string;
  productVariant: { name: string } | null;
}

interface SupplierMaterialIssue {
  id: string;
  settlementStatus: "pending" | "partially_settled" | "fully_settled" | "cancelled";
  supplier: { name: string } | null;
  warehouse: { name: string } | null;
  lines: SupplierMaterialIssueLine[];
}

const STATUS_TONE: Record<SupplierMaterialIssue["settlementStatus"], "sky" | "amber" | "accent" | "slate"> = {
  pending: "sky",
  partially_settled: "amber",
  fully_settled: "accent",
  cancelled: "slate",
};

export function SupplierMaterialIssuesClient({
  issues,
  warehouses,
  suppliers,
  variants,
  canManage,
}: {
  issues: SupplierMaterialIssue[];
  warehouses: { id: string; name: string }[];
  suppliers: { id: string; label: string }[];
  variants: { id: string; label: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(createSupplierMaterialIssueAction, undefined);
  useActionToast(state, pending, "Supplier material issue created.");
  const toast = useToast();
  const [, startTransition] = useTransition();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function handleStatus(id: string, status: "partially_settled" | "fully_settled" | "cancelled") {
    startTransition(async () => {
      const result = await setSupplierMaterialIssueStatusAction(id, status);
      toast(result.error ?? "Supplier material issue updated.", result.error ? "error" : "success");
    });
  }

  const totals = issues.reduce(
    (acc, i) => {
      const value = i.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitCost), 0);
      acc.total += value;
      if (i.settlementStatus === "fully_settled") acc.settled += value;
      return acc;
    },
    { total: 0, settled: 0 },
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-[12.5px] font-medium text-slate-500">Total material issued</p>
          <p className="text-[22px] font-semibold text-slate-900">{totals.total.toLocaleString()}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[12.5px] font-medium text-slate-500">Settled in purchases (GRNs)</p>
          <p className="text-[22px] font-semibold text-slate-900">{totals.settled.toLocaleString()}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[12.5px] font-medium text-slate-500">Outstanding material credit</p>
          <p className="text-[22px] font-semibold text-slate-900">{(totals.total - totals.settled).toLocaleString()}</p>
        </Card>
      </div>

      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Issue raw materials</h3>
          <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="supplierId">Supplier</Label>
              <Select id="supplierId" name="supplierId" required defaultValue="">
                <option value="" disabled>
                  Select supplier
                </option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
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
              <Label htmlFor="note">Note (optional)</Label>
              <Input id="note" name="note" />
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-3 sm:w-fit">
              {pending ? "Saving..." : "Create issue"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Supplier</th>
              <th className="px-4 py-2.5">Warehouse</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {issues.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                  No supplier material issues found. Click &quot;Issue raw materials&quot; to create one.
                </td>
              </tr>
            )}
            {issues.map((i) => {
              const isExpanded = expandedId === i.id;
              const total = i.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitCost), 0);
              return (
                <Fragment key={i.id}>
                  <tr>
                    <td className="px-4 py-2.5">{i.supplier?.name ?? "—"}</td>
                    <td className="px-4 py-2.5">{i.warehouse?.name ?? "—"}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={STATUS_TONE[i.settlementStatus]}>{i.settlementStatus.replace("_", " ")}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : i.id)}
                        className="mr-3 text-xs font-medium text-slate-500 hover:underline"
                      >
                        {isExpanded ? "Hide lines" : `Lines${i.lines.length > 0 ? ` (${i.lines.length})` : ""}`}
                      </button>
                      {canManage && i.settlementStatus === "pending" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStatus(i.id, "partially_settled")}
                            className="mr-3 text-xs font-medium text-brand-700 hover:underline"
                          >
                            Mark partially settled
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatus(i.id, "cancelled")}
                            className="mr-3 text-xs font-medium text-slate-500 hover:underline"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {canManage && (i.settlementStatus === "pending" || i.settlementStatus === "partially_settled") && (
                        <button
                          type="button"
                          onClick={() => handleStatus(i.id, "fully_settled")}
                          className="text-xs font-medium text-brand-700 hover:underline"
                        >
                          Mark fully settled
                        </button>
                      )}
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr>
                      <td colSpan={4} className="bg-slate-50 px-4 py-4">
                        <div className="space-y-3">
                          {i.lines.length > 0 && (
                            <table className="w-full text-left text-xs">
                              <thead className="text-slate-500">
                                <tr>
                                  <th className="pb-1.5">Product</th>
                                  <th className="pb-1.5 text-right">Qty</th>
                                  <th className="pb-1.5 text-right">Unit cost</th>
                                  <th className="pb-1.5 text-right">Total</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {i.lines.map((l) => (
                                  <tr key={l.id}>
                                    <td className="py-1.5">{l.productVariant?.name ?? "—"}</td>
                                    <td className="py-1.5 text-right">{Number(l.qty).toLocaleString()}</td>
                                    <td className="py-1.5 text-right">{Number(l.unitCost).toLocaleString()}</td>
                                    <td className="py-1.5 text-right font-medium">
                                      {(Number(l.qty) * Number(l.unitCost)).toLocaleString()}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                              <tfoot>
                                <tr className="border-t border-slate-200 font-semibold text-slate-900">
                                  <td colSpan={3} className="pt-1.5 text-right">
                                    Total issued
                                  </td>
                                  <td className="pt-1.5 text-right">{total.toLocaleString()}</td>
                                </tr>
                              </tfoot>
                            </table>
                          )}
                          {canManage && <AddSupplierMaterialIssueLineForm issueId={i.id} variants={variants} />}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function AddSupplierMaterialIssueLineForm({
  issueId,
  variants,
}: {
  issueId: string;
  variants: { id: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState(addSupplierMaterialIssueLineAction, undefined);
  useActionToast(state, pending, "Line added.");

  return (
    <form action={formAction} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
      <input type="hidden" name="issueId" value={issueId} />
      <div className="sm:col-span-2">
        <Label htmlFor={`variant_${issueId}`}>Product</Label>
        <Select id={`variant_${issueId}`} name="productVariantId" required defaultValue="">
          <option value="" disabled>
            Select product
          </option>
          {variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label htmlFor={`qty_${issueId}`}>Qty</Label>
        <Input id={`qty_${issueId}`} name="qty" type="number" step="0.01" defaultValue="1" required />
      </div>
      <div>
        <Label htmlFor={`cost_${issueId}`}>Unit cost</Label>
        <Input id={`cost_${issueId}`} name="unitCost" type="number" step="0.01" defaultValue="0" required />
      </div>
      <Button type="submit" disabled={pending} variant="outline" className="sm:col-span-4 sm:w-fit">
        {pending ? "Adding..." : "Add line"}
      </Button>
    </form>
  );
}
