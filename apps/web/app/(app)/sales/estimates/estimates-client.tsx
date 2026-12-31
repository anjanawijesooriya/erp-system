"use client";

import { Fragment, useActionState, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import {
  addEstimateLineAction,
  convertEstimateToInvoiceAction,
  createEstimateAction,
  removeEstimateLineAction,
  setEstimateStatusAction,
} from "./actions";

interface EstimateLine {
  id: string;
  description: string;
  qty: string;
  unitPrice: string;
}

interface Estimate {
  id: string;
  description: string;
  amount: string;
  insuranceCompany: string | null;
  status: "draft" | "approved" | "rejected" | "invoiced";
  customer: { name: string } | null;
  lines: EstimateLine[];
}

export function EstimatesClient({
  estimates,
  customers,
  branches,
  variants,
  canManage,
  canConvert,
}: {
  estimates: Estimate[];
  customers: { id: string; label: string }[];
  branches: { id: string; name: string }[];
  variants: { id: string; label: string }[];
  canManage: boolean;
  canConvert: boolean;
}) {
  const [state, formAction, pending] = useActionState(createEstimateAction, undefined);
  useActionToast(state, pending, "Estimate created.");
  const toast = useToast();
  const [, startTransition] = useTransition();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function handleStatus(id: string, status: "approved" | "rejected") {
    startTransition(async () => {
      const result = await setEstimateStatusAction(id, status);
      toast(result.error ?? "Estimate updated.", result.error ? "error" : "success");
    });
  }

  function handleRemoveLine(estimateId: string, lineId: string) {
    startTransition(async () => {
      const result = await removeEstimateLineAction(estimateId, lineId);
      toast(result.error ?? "Line removed.", result.error ? "error" : "success");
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
              <Label htmlFor="description">Description</Label>
              <Input id="description" name="description" placeholder="e.g. Front bumper repair & painting" required />
            </div>
            <div>
              <Label htmlFor="amount">Amount</Label>
              <Input id="amount" name="amount" type="number" step="0.01" min="0" required />
            </div>
            <div>
              <Label htmlFor="insuranceCompany">Insurance company (optional)</Label>
              <Input id="insuranceCompany" name="insuranceCompany" placeholder="e.g. Ceylinco Insurance" />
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
            {estimates.map((e) => {
              const isExpanded = expandedId === e.id;
              return (
              <Fragment key={e.id}>
              <tr>
                <td className="px-4 py-2.5">{e.customer?.name ?? "—"}</td>
                <td className="px-4 py-2.5">
                  {e.description}
                  {e.insuranceCompany && (
                    <p className="mt-0.5 text-xs text-slate-400">Insurance: {e.insuranceCompany}</p>
                  )}
                </td>
                <td className="px-4 py-2.5 text-right">{Number(e.amount).toFixed(2)}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={e.status === "draft" ? "sky" : e.status === "approved" ? "accent" : e.status === "invoiced" ? "accent" : "slate"}>
                    {e.status}
                  </Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : e.id)}
                    className="mr-3 text-xs font-medium text-slate-500 hover:underline"
                  >
                    {isExpanded ? "Hide lines" : `Lines${e.lines.length > 0 ? ` (${e.lines.length})` : ""}`}
                  </button>
                  {canManage && e.status === "draft" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatus(e.id, "approved")}
                        className="mr-3 text-xs font-medium text-brand-700 hover:underline"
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
                    </>
                  )}
                </td>
              </tr>
              {isExpanded && (
                <tr>
                  <td colSpan={5} className="bg-slate-50 px-4 py-4">
                    <div className="space-y-2">
                      {e.lines.length > 0 && (
                        <table className="w-full text-left text-xs">
                          <thead className="text-slate-500">
                            <tr>
                              <th className="pb-1.5">Description</th>
                              <th className="pb-1.5 text-right">Qty</th>
                              <th className="pb-1.5 text-right">Unit price</th>
                              <th className="pb-1.5 text-right">Total</th>
                              <th className="pb-1.5" />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {e.lines.map((l) => (
                              <tr key={l.id}>
                                <td className="py-1.5">{l.description}</td>
                                <td className="py-1.5 text-right">{Number(l.qty).toLocaleString()}</td>
                                <td className="py-1.5 text-right">{Number(l.unitPrice).toLocaleString()}</td>
                                <td className="py-1.5 text-right font-medium">
                                  {(Number(l.qty) * Number(l.unitPrice)).toLocaleString()}
                                </td>
                                <td className="py-1.5 text-right">
                                  {canManage && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveLine(e.id, l.id)}
                                      className="text-danger-600 hover:underline"
                                    >
                                      Remove
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      {canManage && <AddEstimateLineForm estimateId={e.id} />}
                      {canConvert && e.status === "approved" && (
                        <ConvertToInvoiceForm estimateId={e.id} variants={variants} branches={branches} />
                      )}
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

function AddEstimateLineForm({ estimateId }: { estimateId: string }) {
  const [state, formAction, pending] = useActionState(addEstimateLineAction, undefined);
  useActionToast(state, pending, "Line added.");

  return (
    <form action={formAction} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
      <input type="hidden" name="estimateId" value={estimateId} />
      <div className="sm:col-span-2">
        <Label htmlFor={`desc_${estimateId}`}>Description</Label>
        <Input id={`desc_${estimateId}`} name="description" placeholder="e.g. Rear bumper repaint" required />
      </div>
      <div>
        <Label htmlFor={`qty_${estimateId}`}>Qty</Label>
        <Input id={`qty_${estimateId}`} name="qty" type="number" step="0.01" defaultValue="1" required />
      </div>
      <div>
        <Label htmlFor={`price_${estimateId}`}>Unit price</Label>
        <Input id={`price_${estimateId}`} name="unitPrice" type="number" step="0.01" defaultValue="0" required />
      </div>
      <Button type="submit" disabled={pending} variant="outline" className="sm:col-span-4 sm:w-fit">
        {pending ? "Adding..." : "Add line"}
      </Button>
    </form>
  );
}

function ConvertToInvoiceForm({
  estimateId,
  variants,
  branches,
}: {
  estimateId: string;
  variants: { id: string; label: string }[];
  branches: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(convertEstimateToInvoiceAction, undefined);
  useActionToast(state, pending, "Converted to a sales invoice.");

  return (
    <form action={formAction} className="grid grid-cols-1 gap-2 border-t border-slate-200 pt-3 sm:grid-cols-4">
      <input type="hidden" name="estimateId" value={estimateId} />
      <div className="sm:col-span-2">
        <Label htmlFor={`conv_variant_${estimateId}`}>Bill as (product/service)</Label>
        <Select id={`conv_variant_${estimateId}`} name="productVariantId" required defaultValue="">
          <option value="" disabled>
            Select product/service
          </option>
          {variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label htmlFor={`conv_branch_${estimateId}`}>Branch</Label>
        <Select id={`conv_branch_${estimateId}`} name="branchId" required defaultValue="">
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
      <Button type="submit" disabled={pending} className="sm:col-span-4 sm:w-fit">
        {pending ? "Converting..." : "Convert to sales invoice"}
      </Button>
    </form>
  );
}
