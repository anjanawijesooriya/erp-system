"use client";

import { Fragment, useActionState, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { addMaterialIssueLineAction, createMaterialIssueAction, setMaterialIssueStatusAction } from "./actions";

interface MaterialIssueLine {
  id: string;
  qty: string;
  unitCost: string;
  productVariant: { name: string } | null;
}

interface MaterialIssue {
  id: string;
  status: "issued" | "partially_invoiced" | "fully_invoiced";
  note: string | null;
  project: { name: string } | null;
  customer: { name: string } | null;
  warehouse: { name: string } | null;
  lines: MaterialIssueLine[];
}

const STATUS_TONE: Record<MaterialIssue["status"], "sky" | "amber" | "accent"> = {
  issued: "sky",
  partially_invoiced: "amber",
  fully_invoiced: "accent",
};

export function MaterialIssuesClient({
  issues,
  warehouses,
  projects,
  customers,
  variants,
  canManage,
}: {
  issues: MaterialIssue[];
  warehouses: { id: string; name: string }[];
  projects: { id: string; label: string }[];
  customers: { id: string; label: string }[];
  variants: { id: string; label: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(createMaterialIssueAction, undefined);
  useActionToast(state, pending, "Material issue created.");
  const toast = useToast();
  const [, startTransition] = useTransition();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function handleStatus(id: string, status: "partially_invoiced" | "fully_invoiced") {
    startTransition(async () => {
      const result = await setMaterialIssueStatusAction(id, status);
      toast(result.error ?? "Material issue updated.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Issue materials</h3>
          <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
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
              <Label htmlFor="projectId">Project (optional)</Label>
              <Select id="projectId" name="projectId" defaultValue="">
                <option value="">—</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="customerId">Customer (optional)</Label>
              <Select id="customerId" name="customerId" defaultValue="">
                <option value="">—</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="note">Note (optional)</Label>
              <Input id="note" name="note" />
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-4 sm:w-fit">
              {pending ? "Saving..." : "Create issue"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Warehouse</th>
              <th className="px-4 py-2.5">Project / customer</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {issues.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                  No material issues yet.
                </td>
              </tr>
            )}
            {issues.map((i) => {
              const isExpanded = expandedId === i.id;
              const total = i.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitCost), 0);
              return (
                <Fragment key={i.id}>
                  <tr>
                    <td className="px-4 py-2.5">{i.warehouse?.name ?? "—"}</td>
                    <td className="px-4 py-2.5">{i.project?.name ?? i.customer?.name ?? "—"}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={STATUS_TONE[i.status]}>{i.status.replace("_", " ")}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : i.id)}
                        className="mr-3 text-xs font-medium text-slate-500 hover:underline"
                      >
                        {isExpanded ? "Hide lines" : `Lines${i.lines.length > 0 ? ` (${i.lines.length})` : ""}`}
                      </button>
                      {canManage && i.status === "issued" && (
                        <button
                          type="button"
                          onClick={() => handleStatus(i.id, "partially_invoiced")}
                          className="mr-3 text-xs font-medium text-brand-700 hover:underline"
                        >
                          Mark partially invoiced
                        </button>
                      )}
                      {canManage && i.status !== "fully_invoiced" && (
                        <button
                          type="button"
                          onClick={() => handleStatus(i.id, "fully_invoiced")}
                          className="text-xs font-medium text-brand-700 hover:underline"
                        >
                          Mark fully invoiced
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
                          {canManage && <AddMaterialIssueLineForm issueId={i.id} variants={variants} />}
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

function AddMaterialIssueLineForm({ issueId, variants }: { issueId: string; variants: { id: string; label: string }[] }) {
  const [state, formAction, pending] = useActionState(addMaterialIssueLineAction, undefined);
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
