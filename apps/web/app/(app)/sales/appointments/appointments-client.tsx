"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { createAppointmentAction, setAppointmentStatusAction } from "./actions";

interface Appointment {
  id: string;
  title: string;
  scheduledAt: string | Date;
  status: "scheduled" | "completed" | "cancelled";
  customer: { name: string } | null;
}

export function AppointmentsClient({
  appointments,
  customers,
  canManage,
}: {
  appointments: Appointment[];
  customers: { id: string; label: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(createAppointmentAction, undefined);
  useActionToast(state, pending, "Appointment scheduled.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  function handleStatus(id: string, status: "completed" | "cancelled") {
    startTransition(async () => {
      const result = await setAppointmentStatusAction(id, status);
      toast(result.error ?? "Appointment updated.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Schedule an appointment</h3>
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
              <Label htmlFor="title">Title</Label>
              <Input id="title" name="title" placeholder="e.g. Saree fitting" required />
            </div>
            <div>
              <Label htmlFor="scheduledAt">Date & time</Label>
              <Input id="scheduledAt" name="scheduledAt" type="datetime-local" required />
            </div>
            <div>
              <Label htmlFor="note">Note (optional)</Label>
              <Input id="note" name="note" />
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-4 sm:w-fit">
              {pending ? "Saving..." : "Schedule"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Customer</th>
              <th className="px-4 py-2.5">Title</th>
              <th className="px-4 py-2.5">When</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {appointments.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  No appointments scheduled yet.
                </td>
              </tr>
            )}
            {appointments.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-2.5">{a.customer?.name ?? "—"}</td>
                <td className="px-4 py-2.5">{a.title}</td>
                <td className="px-4 py-2.5">{new Date(a.scheduledAt).toLocaleString()}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={a.status === "scheduled" ? "sky" : a.status === "completed" ? "accent" : "slate"}>
                    {a.status}
                  </Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  {canManage && a.status === "scheduled" && (
                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => handleStatus(a.id, "completed")}
                        className="text-xs font-medium text-brand-700 hover:underline"
                      >
                        Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatus(a.id, "cancelled")}
                        className="text-xs font-medium text-slate-500 hover:underline"
                      >
                        Cancel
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
