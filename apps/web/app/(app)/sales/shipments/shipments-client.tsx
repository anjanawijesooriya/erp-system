"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { createShipmentAction, setShipmentStatusAction } from "./actions";

interface Shipment {
  id: string;
  courierName: string;
  trackingNumber: string | null;
  status: "booked" | "in_transit" | "delivered" | "failed";
  customer: { name: string } | null;
}

const STATUS_TONE: Record<Shipment["status"], "sky" | "amber" | "accent" | "slate"> = {
  booked: "sky",
  in_transit: "amber",
  delivered: "accent",
  failed: "slate",
};

export function ShipmentsClient({
  shipments,
  customers,
  canManage,
}: {
  shipments: Shipment[];
  customers: { id: string; label: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(createShipmentAction, undefined);
  useActionToast(state, pending, "Shipment booked.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  function handleStatus(id: string, status: "in_transit" | "delivered" | "failed") {
    startTransition(async () => {
      const result = await setShipmentStatusAction(id, status);
      toast(result.error ?? "Shipment updated.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Book a shipment</h3>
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
              <Label htmlFor="courierName">Courier</Label>
              <Input id="courierName" name="courierName" placeholder="e.g. Fardar Express" required />
            </div>
            <div>
              <Label htmlFor="trackingNumber">Tracking # (optional)</Label>
              <Input id="trackingNumber" name="trackingNumber" />
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-4 sm:w-fit">
              {pending ? "Saving..." : "Book shipment"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Customer</th>
              <th className="px-4 py-2.5">Courier</th>
              <th className="px-4 py-2.5">Tracking #</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shipments.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  No shipments yet.
                </td>
              </tr>
            )}
            {shipments.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-2.5">{s.customer?.name ?? "—"}</td>
                <td className="px-4 py-2.5">{s.courierName}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{s.trackingNumber ?? "—"}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={STATUS_TONE[s.status]}>{s.status.replace("_", " ")}</Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  {canManage && s.status === "booked" && (
                    <button
                      type="button"
                      onClick={() => handleStatus(s.id, "in_transit")}
                      className="text-xs font-medium text-brand-700 hover:underline"
                    >
                      Mark in transit
                    </button>
                  )}
                  {canManage && s.status === "in_transit" && (
                    <button
                      type="button"
                      onClick={() => handleStatus(s.id, "delivered")}
                      className="text-xs font-medium text-brand-700 hover:underline"
                    >
                      Mark delivered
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
