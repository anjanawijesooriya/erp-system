"use client";

import { useActionState, useState, useTransition } from "react";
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
  endAt: string | Date;
  location: string | null;
  isRecurring: boolean;
  status: "scheduled" | "completed" | "cancelled";
  participantType: "customer" | "supplier" | "other";
  customer: { name: string } | null;
  supplier: { name: string } | null;
  otherParticipantName: string | null;
}

function participantName(a: Appointment) {
  if (a.participantType === "customer") return a.customer?.name ?? "—";
  if (a.participantType === "supplier") return a.supplier?.name ?? "—";
  return a.otherParticipantName ?? "—";
}

export function AppointmentsClient({
  appointments,
  customers,
  suppliers,
  branches,
  canManage,
}: {
  appointments: Appointment[];
  customers: { id: string; label: string }[];
  suppliers: { id: string; label: string }[];
  branches: { id: string; name: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(createAppointmentAction, undefined);
  useActionToast(state, pending, "Appointment scheduled.");
  const toast = useToast();
  const [, startTransition] = useTransition();
  const [participantType, setParticipantType] = useState<"customer" | "supplier" | "other">("customer");

  function handleStatus(id: string, status: "completed" | "cancelled") {
    startTransition(async () => {
      const result = await setAppointmentStatusAction(id, status);
      toast(result.error ?? "Appointment updated.", result.error ? "error" : "success");
    });
  }

  const byDay = new Map<string, Appointment[]>();
  for (const a of [...appointments].sort((x, y) => new Date(x.scheduledAt).getTime() - new Date(y.scheduledAt).getTime())) {
    const key = new Date(a.scheduledAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key)!.push(a);
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Schedule an appointment</h3>
          <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="participantType">Participant type</Label>
              <Select
                id="participantType"
                name="participantType"
                value={participantType}
                onChange={(e) => setParticipantType(e.target.value as typeof participantType)}
              >
                <option value="customer">Customer</option>
                <option value="supplier">Supplier</option>
                <option value="other">Other</option>
              </Select>
            </div>
            {participantType === "customer" && (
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
            )}
            {participantType === "supplier" && (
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
            )}
            {participantType === "other" && (
              <div>
                <Label htmlFor="otherParticipantName">Name</Label>
                <Input id="otherParticipantName" name="otherParticipantName" required />
              </div>
            )}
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
              <Label htmlFor="title">Title</Label>
              <Input id="title" name="title" placeholder="e.g. Saree fitting" required />
            </div>
            <div>
              <Label htmlFor="scheduledAt">Start</Label>
              <Input id="scheduledAt" name="scheduledAt" type="datetime-local" required />
            </div>
            <div>
              <Label htmlFor="endAt">End</Label>
              <Input id="endAt" name="endAt" type="datetime-local" required />
            </div>
            <div>
              <Label htmlFor="location">Location (optional)</Label>
              <Input id="location" name="location" />
            </div>
            <div>
              <Label htmlFor="note">Note (optional)</Label>
              <Input id="note" name="note" />
            </div>
            <label className="flex items-center gap-2 self-end text-xs font-medium text-slate-600">
              <input type="checkbox" name="isRecurring" className="h-4 w-4" />
              Recurring appointment
            </label>
            <Button type="submit" disabled={pending} className="sm:col-span-4 sm:w-fit">
              {pending ? "Saving..." : "Schedule"}
            </Button>
          </form>
        </Card>
      )}

      {appointments.length === 0 ? (
        <Card className="p-6 text-center text-sm text-slate-400">No appointments scheduled yet.</Card>
      ) : (
        [...byDay.entries()].map(([day, items]) => (
          <Card key={day} className="overflow-hidden p-0">
            <div className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{day}</div>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {items.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">
                      {new Date(a.scheduledAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                      {" – "}
                      {new Date(a.endAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-2.5">{participantName(a)}</td>
                    <td className="px-4 py-2.5">
                      {a.title}
                      {a.location && <span className="ml-2 text-xs text-slate-400">@ {a.location}</span>}
                      {a.isRecurring && (
                        <Badge tone="violet" className="ml-2">
                          Recurring
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={a.status === "scheduled" ? "sky" : a.status === "completed" ? "accent" : "slate"}>{a.status}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {canManage && a.status === "scheduled" && (
                        <div className="flex justify-end gap-3">
                          <button type="button" onClick={() => handleStatus(a.id, "completed")} className="text-xs font-medium text-brand-700 hover:underline">
                            Complete
                          </button>
                          <button type="button" onClick={() => handleStatus(a.id, "cancelled")} className="text-xs font-medium text-slate-500 hover:underline">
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
        ))
      )}
    </div>
  );
}
