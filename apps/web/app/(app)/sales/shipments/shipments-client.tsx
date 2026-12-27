"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { createShipmentAction, setShipmentStatusAction, markShipmentCodCollectedAction } from "./actions";

interface Shipment {
  id: string;
  courierName: string;
  provider: "manual" | "fardar" | "koombiyo" | "dhl";
  trackingNumber: string | null;
  status: "booked" | "in_transit" | "delivered" | "failed";
  customer: { name: string } | null;
  invoice: { docNumber: string } | null;
  codAmount: string | null;
  codCollected: boolean;
}

interface InvoiceOption {
  id: string;
  docNumber: string;
  customerId: string;
  balance: number;
}

const STATUS_TONE: Record<Shipment["status"], "sky" | "amber" | "accent" | "slate"> = {
  booked: "sky",
  in_transit: "amber",
  delivered: "accent",
  failed: "slate",
};

const PROVIDER_LABELS: Record<Shipment["provider"], string> = {
  manual: "Manual / other",
  fardar: "Fardar Express",
  koombiyo: "Koombiyo Delivery",
  dhl: "DHL Express",
};

export function ShipmentsClient({
  shipments,
  customers,
  invoices,
  enabledProviders,
  canManage,
}: {
  shipments: Shipment[];
  customers: { id: string; label: string }[];
  invoices: InvoiceOption[];
  enabledProviders: { value: string; label: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(createShipmentAction, undefined);
  useActionToast(state, pending, "Shipment booked.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  const [customerId, setCustomerId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [provider, setProvider] = useState("manual");
  const [isCod, setIsCod] = useState(false);

  const customerInvoices = useMemo(
    () => invoices.filter((inv) => inv.customerId === customerId && inv.balance > 0.01),
    [invoices, customerId],
  );
  const selectedInvoice = customerInvoices.find((inv) => inv.id === invoiceId);

  function handleStatus(id: string, status: "in_transit" | "delivered" | "failed") {
    startTransition(async () => {
      const result = await setShipmentStatusAction(id, status);
      toast(result.error ?? "Shipment updated.", result.error ? "error" : "success");
    });
  }

  function handleMarkCollected(id: string) {
    startTransition(async () => {
      const result = await markShipmentCodCollectedAction(id);
      toast(result.error ?? "COD marked as collected.", result.error ? "error" : "success");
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
              <Select
                id="customerId"
                name="customerId"
                required
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  setInvoiceId("");
                }}
              >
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
              <Label htmlFor="invoiceId">Linked invoice (optional)</Label>
              <Select id="invoiceId" name="invoiceId" value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)}>
                <option value="">— No invoice —</option>
                {customerInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.docNumber} — balance {inv.balance.toLocaleString()}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="provider">Courier</Label>
              <Select id="provider" name="provider" value={provider} onChange={(e) => setProvider(e.target.value)}>
                <option value="manual">Other / not listed</option>
                {enabledProviders.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
              {provider === "manual" && (
                <Input name="courierName" placeholder="Courier name" required className="mt-1.5" />
              )}
              {provider !== "manual" && (
                <input type="hidden" name="courierName" value={PROVIDER_LABELS[provider as Shipment["provider"]]} />
              )}
              {enabledProviders.length === 0 && (
                <p className="mt-1 text-xs text-slate-400">
                  No couriers configured yet —{" "}
                  <a href="/settings/courier-integrations" className="text-brand-700 hover:underline">
                    set one up
                  </a>
                  .
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="trackingNumber">Waybill / tracking # (optional)</Label>
              <Input id="trackingNumber" name="trackingNumber" placeholder="Enter once booked on the courier's portal" />
            </div>
            <div>
              <Label htmlFor="customerMobile">Customer mobile (optional)</Label>
              <Input id="customerMobile" name="customerMobile" placeholder="07XXXXXXXX" />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="destinationAddress">Destination address (optional)</Label>
              <Input id="destinationAddress" name="destinationAddress" placeholder="Delivery address" />
            </div>
            <div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={isCod}
                  onChange={(e) => {
                    setIsCod(e.target.checked);
                  }}
                  className="h-4 w-4"
                  disabled={!invoiceId}
                />
                Cash on delivery
              </label>
              {!invoiceId && <p className="mt-1 text-xs text-slate-400">Link an invoice to collect COD against it.</p>}
            </div>
            {isCod && invoiceId && (
              <div>
                <Label htmlFor="codAmount">Amount to collect</Label>
                <Input
                  id="codAmount"
                  name="codAmount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  defaultValue={selectedInvoice?.balance.toFixed(2)}
                  required
                />
              </div>
            )}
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
              <th className="px-4 py-2.5">Invoice</th>
              <th className="px-4 py-2.5">Courier</th>
              <th className="px-4 py-2.5">Tracking #</th>
              <th className="px-4 py-2.5">COD</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shipments.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                  No shipments yet.
                </td>
              </tr>
            )}
            {shipments.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-2.5">{s.customer?.name ?? "—"}</td>
                <td className="px-4 py-2.5">{s.invoice?.docNumber ?? "—"}</td>
                <td className="px-4 py-2.5">{s.courierName}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{s.trackingNumber ?? "—"}</td>
                <td className="px-4 py-2.5">
                  {s.codAmount ? (
                    <Badge tone={s.codCollected ? "accent" : "amber"}>
                      {Number(s.codAmount).toLocaleString()} {s.codCollected ? "collected" : "pending"}
                    </Badge>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={STATUS_TONE[s.status]}>{s.status.replace("_", " ")}</Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <div className="flex items-center justify-end gap-3">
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
                    {canManage && s.codAmount && !s.codCollected && (
                      <button
                        type="button"
                        onClick={() => handleMarkCollected(s.id)}
                        className="text-xs font-medium text-success-700 hover:underline"
                      >
                        Mark COD collected
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
