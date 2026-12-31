"use client";

import { Fragment, useActionState, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import {
  addServiceJobEquipmentAction,
  addServiceJobLineAction,
  createServiceJobAction,
  removeServiceJobEquipmentAction,
  removeServiceJobLineAction,
  setServiceJobStatusAction,
} from "./actions";

interface ServiceJobLine {
  id: string;
  description: string;
  qty: string;
  unitPrice: string;
  productVariant: { name: string } | null;
  technician: { name: string } | null;
}

interface ServiceJobEquipment {
  id: string;
  productName: string;
  brand: string | null;
  model: string | null;
  serialNo: string | null;
  warrantyNo: string | null;
  defectType: string | null;
  remarks: string | null;
}

interface ServiceJob {
  id: string;
  itemDescription: string;
  status: "open" | "in_progress" | "completed" | "cancelled";
  customer: { name: string } | null;
  customFieldValues?: unknown;
  lines: ServiceJobLine[];
  equipment: ServiceJobEquipment[];
}

interface CustomFieldDef {
  id: string;
  fieldKey: string;
  label: string;
  fieldType: "text" | "number" | "date" | "select";
  options: unknown;
  required: boolean;
}

const STATUS_TONE: Record<ServiceJob["status"], "sky" | "amber" | "accent" | "slate"> = {
  open: "sky",
  in_progress: "amber",
  completed: "accent",
  cancelled: "slate",
};

export function ServiceJobsClient({
  jobs,
  customers,
  branches,
  canManage,
  customFields,
  variants,
  technicians,
}: {
  jobs: ServiceJob[];
  customers: { id: string; label: string }[];
  branches: { id: string; name: string }[];
  canManage: boolean;
  customFields: CustomFieldDef[];
  variants: { id: string; label: string }[];
  technicians: { id: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState(createServiceJobAction, undefined);
  useActionToast(state, pending, "Service job created.");
  const toast = useToast();
  const [, startTransition] = useTransition();
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  function handleStatus(id: string, status: "in_progress" | "completed" | "cancelled") {
    startTransition(async () => {
      const result = await setServiceJobStatusAction(id, status);
      toast(result.error ?? "Job updated.", result.error ? "error" : "success");
    });
  }

  function handleRemoveLine(jobId: string, lineId: string) {
    startTransition(async () => {
      const result = await removeServiceJobLineAction(jobId, lineId);
      toast(result.error ?? "Line removed.", result.error ? "error" : "success");
    });
  }

  function handleRemoveEquipment(jobId: string, equipmentId: string) {
    startTransition(async () => {
      const result = await removeServiceJobEquipmentAction(jobId, equipmentId);
      toast(result.error ?? "Equipment removed.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5 print:hidden">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Open a service job</h3>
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
              <Label htmlFor="itemDescription">Item</Label>
              <Input id="itemDescription" name="itemDescription" placeholder="e.g. Washing machine - won't spin" required />
            </div>
            <div>
              <Label htmlFor="note">Note (optional)</Label>
              <Input id="note" name="note" />
            </div>
            {customFields.map((f) => (
              <div key={f.id}>
                <Label htmlFor={`cf_${f.fieldKey}`}>
                  {f.label}
                  {!f.required && " (optional)"}
                </Label>
                {f.fieldType === "select" ? (
                  <Select id={`cf_${f.fieldKey}`} name={`cf_${f.fieldKey}`} required={f.required} defaultValue="">
                    <option value="" disabled={f.required}>
                      Select {f.label.toLowerCase()}
                    </option>
                    {(Array.isArray(f.options) ? (f.options as string[]) : []).map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    id={`cf_${f.fieldKey}`}
                    name={`cf_${f.fieldKey}`}
                    type={f.fieldType === "number" ? "number" : f.fieldType === "date" ? "date" : "text"}
                    required={f.required}
                  />
                )}
              </div>
            ))}
            <Button type="submit" disabled={pending} className="sm:col-span-3 sm:w-fit">
              {pending ? "Saving..." : "Open job"}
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
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jobs.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                  No service jobs yet.
                </td>
              </tr>
            )}
            {jobs.map((j) => {
              const chargedTotal = j.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitPrice), 0);
              const isExpanded = expandedJobId === j.id;
              return (
              <Fragment key={j.id}>
              <tr>
                <td className="px-4 py-2.5">{j.customer?.name ?? "—"}</td>
                <td className="px-4 py-2.5">
                  {j.itemDescription}
                  {(() => {
                    const values = (j.customFieldValues ?? {}) as Record<string, string | number>;
                    const shown = customFields.filter((f) => values[f.fieldKey] !== undefined && values[f.fieldKey] !== "");
                    if (shown.length === 0) return null;
                    return (
                      <p className="mt-0.5 text-xs text-slate-400">
                        {shown.map((f) => `${f.label}: ${values[f.fieldKey]}`).join(" · ")}
                      </p>
                    );
                  })()}
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={STATUS_TONE[j.status]}>{j.status.replace("_", " ")}</Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => setExpandedJobId(isExpanded ? null : j.id)}
                    className="mr-3 text-xs font-medium text-slate-500 hover:underline"
                  >
                    {isExpanded ? "Hide details" : "Details"}
                  </button>
                  {canManage && j.status === "open" && (
                    <button
                      type="button"
                      onClick={() => handleStatus(j.id, "in_progress")}
                      className="text-xs font-medium text-brand-700 hover:underline"
                    >
                      Start
                    </button>
                  )}
                  {canManage && j.status === "in_progress" && (
                    <button
                      type="button"
                      onClick={() => handleStatus(j.id, "completed")}
                      className="text-xs font-medium text-brand-700 hover:underline"
                    >
                      Complete
                    </button>
                  )}
                </td>
              </tr>
              {isExpanded && (
                <tr>
                  <td colSpan={4} className="bg-slate-50 px-4 py-4">
                    <div className="space-y-5">
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                          Customer equipment brought in
                        </h4>
                        {j.equipment.length > 0 && (
                          <table className="w-full text-left text-xs">
                            <thead className="text-slate-500">
                              <tr>
                                <th className="pb-1.5">Product</th>
                                <th className="pb-1.5">Brand</th>
                                <th className="pb-1.5">Model</th>
                                <th className="pb-1.5">Serial no</th>
                                <th className="pb-1.5">Warranty no</th>
                                <th className="pb-1.5">Defect</th>
                                <th className="pb-1.5">Remarks</th>
                                <th className="pb-1.5" />
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {j.equipment.map((eq) => (
                                <tr key={eq.id}>
                                  <td className="py-1.5">{eq.productName}</td>
                                  <td className="py-1.5">{eq.brand ?? "—"}</td>
                                  <td className="py-1.5">{eq.model ?? "—"}</td>
                                  <td className="py-1.5">{eq.serialNo ?? "—"}</td>
                                  <td className="py-1.5">{eq.warrantyNo ?? "—"}</td>
                                  <td className="py-1.5">{eq.defectType ?? "—"}</td>
                                  <td className="py-1.5">{eq.remarks ?? "—"}</td>
                                  <td className="py-1.5 text-right">
                                    {canManage && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveEquipment(j.id, eq.id)}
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
                        {canManage && <AddServiceJobEquipmentForm jobId={j.id} />}
                      </div>

                      <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        Parts / services charged
                      </h4>
                      {j.lines.length > 0 && (
                        <table className="w-full text-left text-xs">
                          <thead className="text-slate-500">
                            <tr>
                              <th className="pb-1.5">Description</th>
                              <th className="pb-1.5 text-right">Qty</th>
                              <th className="pb-1.5 text-right">Unit price</th>
                              <th className="pb-1.5 text-right">Total</th>
                              <th className="pb-1.5">Technician</th>
                              <th className="pb-1.5" />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {j.lines.map((l) => (
                              <tr key={l.id}>
                                <td className="py-1.5">{l.description}</td>
                                <td className="py-1.5 text-right">{Number(l.qty).toLocaleString()}</td>
                                <td className="py-1.5 text-right">{Number(l.unitPrice).toLocaleString()}</td>
                                <td className="py-1.5 text-right font-medium">
                                  {(Number(l.qty) * Number(l.unitPrice)).toLocaleString()}
                                </td>
                                <td className="py-1.5">{l.technician?.name ?? "—"}</td>
                                <td className="py-1.5 text-right">
                                  {canManage && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveLine(j.id, l.id)}
                                      className="text-danger-600 hover:underline"
                                    >
                                      Remove
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-slate-200 font-semibold text-slate-900">
                              <td colSpan={3} className="pt-1.5 text-right">
                                Total charged
                              </td>
                              <td className="pt-1.5 text-right">{chargedTotal.toLocaleString()}</td>
                              <td colSpan={2} />
                            </tr>
                          </tfoot>
                        </table>
                      )}
                      {canManage && (
                        <AddServiceJobLineForm jobId={j.id} variants={variants} technicians={technicians} />
                      )}
                      </div>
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

function AddServiceJobLineForm({
  jobId,
  variants,
  technicians,
}: {
  jobId: string;
  variants: { id: string; label: string }[];
  technicians: { id: string; label: string }[];
}) {
  const boundAction = addServiceJobLineAction.bind(null);
  const [state, formAction, pending] = useActionState(boundAction, undefined);
  useActionToast(state, pending, "Line added.");

  return (
    <form action={formAction} className="grid grid-cols-1 gap-2 sm:grid-cols-6">
      <input type="hidden" name="jobId" value={jobId} />
      <div className="sm:col-span-2">
        <Label htmlFor={`desc_${jobId}`}>Description</Label>
        <Input id={`desc_${jobId}`} name="description" placeholder="e.g. Belt replacement" required />
      </div>
      <div>
        <Label htmlFor={`variant_${jobId}`}>Part (optional)</Label>
        <Select id={`variant_${jobId}`} name="productVariantId" defaultValue="">
          <option value="">—</option>
          {variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label htmlFor={`qty_${jobId}`}>Qty</Label>
        <Input id={`qty_${jobId}`} name="qty" type="number" step="0.01" defaultValue="1" required />
      </div>
      <div>
        <Label htmlFor={`price_${jobId}`}>Unit price</Label>
        <Input id={`price_${jobId}`} name="unitPrice" type="number" step="0.01" defaultValue="0" required />
      </div>
      <div>
        <Label htmlFor={`tech_${jobId}`}>Technician</Label>
        <Select id={`tech_${jobId}`} name="technicianUserId" defaultValue="">
          <option value="">—</option>
          {technicians.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </Select>
      </div>
      <Button type="submit" disabled={pending} variant="outline" className="sm:col-span-6 sm:w-fit">
        {pending ? "Adding..." : "Add line"}
      </Button>
    </form>
  );
}

function AddServiceJobEquipmentForm({ jobId }: { jobId: string }) {
  const [state, formAction, pending] = useActionState(addServiceJobEquipmentAction, undefined);
  useActionToast(state, pending, "Equipment added.");

  return (
    <form action={formAction} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
      <input type="hidden" name="jobId" value={jobId} />
      <div>
        <Label htmlFor={`eq_product_${jobId}`}>Product / item</Label>
        <Input id={`eq_product_${jobId}`} name="productName" placeholder="e.g. Front bumper" required />
      </div>
      <div>
        <Label htmlFor={`eq_brand_${jobId}`}>Brand (optional)</Label>
        <Input id={`eq_brand_${jobId}`} name="brand" />
      </div>
      <div>
        <Label htmlFor={`eq_model_${jobId}`}>Model (optional)</Label>
        <Input id={`eq_model_${jobId}`} name="model" />
      </div>
      <div>
        <Label htmlFor={`eq_serial_${jobId}`}>Serial no (optional)</Label>
        <Input id={`eq_serial_${jobId}`} name="serialNo" />
      </div>
      <div>
        <Label htmlFor={`eq_warranty_${jobId}`}>Warranty no (optional)</Label>
        <Input id={`eq_warranty_${jobId}`} name="warrantyNo" />
      </div>
      <div>
        <Label htmlFor={`eq_defect_${jobId}`}>Defect type (optional)</Label>
        <Input id={`eq_defect_${jobId}`} name="defectType" />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor={`eq_remarks_${jobId}`}>Remarks (optional)</Label>
        <Input id={`eq_remarks_${jobId}`} name="remarks" />
      </div>
      <Button type="submit" disabled={pending} variant="outline" className="sm:col-span-4 sm:w-fit">
        {pending ? "Adding..." : "Add equipment"}
      </Button>
    </form>
  );
}
