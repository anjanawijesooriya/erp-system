"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { createServiceJobAction, setServiceJobStatusAction } from "./actions";

interface ServiceJob {
  id: string;
  itemDescription: string;
  status: "open" | "in_progress" | "completed" | "cancelled";
  customer: { name: string } | null;
  customFieldValues?: unknown;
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
  canManage,
  customFields,
}: {
  jobs: ServiceJob[];
  customers: { id: string; label: string }[];
  canManage: boolean;
  customFields: CustomFieldDef[];
}) {
  const [state, formAction, pending] = useActionState(createServiceJobAction, undefined);
  useActionToast(state, pending, "Service job created.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  function handleStatus(id: string, status: "in_progress" | "completed" | "cancelled") {
    startTransition(async () => {
      const result = await setServiceJobStatusAction(id, status);
      toast(result.error ?? "Job updated.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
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
            {jobs.map((j) => (
              <tr key={j.id}>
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
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
