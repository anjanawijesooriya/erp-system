"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Card, EmptyState } from "@erp/ui/card";
import { Button } from "@erp/ui/button";
import { Badge } from "@erp/ui/badge";
import { Sheet, DetailRow, DetailSection } from "@erp/ui/sheet";
import { useToast } from "@erp/ui/toast";
import { PlusIcon, TruckIcon } from "@/components/icons";
import { DeliveryForm } from "./delivery-form";
import { setDeliveryStatusAction } from "./actions";

type DeliveryStatus = "dispatched" | "delivered" | "returned";

interface Delivery {
  id: string;
  docNumber: string;
  deliveryDate: string;
  status: DeliveryStatus;
  note: string | null;
  customer: { name: string } | null;
  warehouse: { name: string } | null;
  invoice: { docNumber: string } | null;
  lines: { productVariantId: string; qty: string; batchNumber: string | null }[];
}

const STATUS_TONE: Record<DeliveryStatus, "sky" | "accent" | "slate"> = {
  dispatched: "sky",
  delivered: "accent",
  returned: "slate",
};

interface InvoiceOption {
  id: string;
  docNumber: string;
  customerId: string;
  warehouseId: string | null;
  lines: { productVariantId: string; qty: number }[];
}

interface StockRow {
  warehouseId: string;
  productVariantId: string;
  quantity: number;
}

export function DeliveriesClient({
  deliveries,
  branches,
  warehouses,
  customers,
  variants,
  invoices,
  stock,
  canCreate,
}: {
  deliveries: Delivery[];
  branches: { id: string; name: string }[];
  warehouses: { id: string; name: string }[];
  customers: { id: string; label: string }[];
  variants: { id: string; label: string }[];
  invoices: InvoiceOption[];
  stock: StockRow[];
  canCreate: boolean;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Delivery | null>(null);
  const toast = useToast();
  const [, startTransition] = useTransition();

  const variantLabel = (id: string) => variants.find((v) => v.id === id)?.label ?? id;
  const hasBatchInfo = selected?.lines.some((l) => l.batchNumber) ?? false;

  function handleStatus(id: string, status: DeliveryStatus) {
    startTransition(async () => {
      const result = await setDeliveryStatusAction(id, status);
      toast(result.error ?? "Delivery updated.", result.error ? "error" : "success");
      setSelected((s) => (s && s.id === id ? { ...s, status } : s));
    });
  }

  return (
    <>
      {canCreate && (
        <div className="mb-6 flex justify-end">
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
            <PlusIcon className="h-4 w-4" />
            New delivery
          </Button>
        </div>
      )}

      {deliveries.length === 0 ? (
        <Card>
          <EmptyState icon={<TruckIcon className="h-5 w-5" />} title="No deliveries yet." description="Post one when goods physically go out." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Doc #</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Warehouse</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Lines</th>
              </tr>
            </thead>
            <tbody>
              {deliveries.map((d) => (
                <tr
                  key={d.id}
                  onClick={() => setSelected(d)}
                  className="cursor-pointer border-t border-slate-100 transition-colors hover:bg-slate-50/70"
                >
                  <td className="px-4 py-2.5 font-medium text-slate-900">{d.docNumber}</td>
                  <td className="px-4 py-2.5 text-slate-600">{d.customer?.name}</td>
                  <td className="px-4 py-2.5 text-slate-600">{d.warehouse?.name}</td>
                  <td className="px-4 py-2.5 text-slate-600">{d.deliveryDate}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={STATUS_TONE[d.status]}>{d.status}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{d.lines.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New delivery"
        description="Ship goods out of a warehouse."
        icon={<TruckIcon className="h-4 w-4" />}
      >
        <DeliveryForm branches={branches} warehouses={warehouses} customers={customers} variants={variants} invoices={invoices} stock={stock} />
      </Sheet>

      <Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.docNumber ?? ""}
        description="Delivery details"
        icon={<TruckIcon className="h-4 w-4" />}
        width="md"
      >
        {selected && (
          <>
            <DetailSection title="Overview">
              <DetailRow label="Customer" value={selected.customer?.name ?? "—"} />
              <DetailRow label="Warehouse" value={selected.warehouse?.name ?? "—"} />
              <DetailRow label="Linked invoice" value={selected.invoice?.docNumber ?? "Delivered directly, no invoice"} />
              <DetailRow label="Delivery date" value={selected.deliveryDate} />
              <DetailRow label="Status" value={<Badge tone={STATUS_TONE[selected.status]}>{selected.status}</Badge>} />
              {selected.note && <DetailRow label="Note" value={selected.note} />}
            </DetailSection>
            <div className="flex flex-wrap items-center gap-2 px-5 pb-1">
              {(["dispatched", "delivered", "returned"] as const)
                .filter((s) => s !== selected.status)
                .map((s) => (
                  <Button key={s} variant="outline" onClick={() => handleStatus(selected.id, s)} className="text-xs">
                    Mark {s}
                  </Button>
                ))}
              <Link href={`/sales/deliveries/${selected.id}`} target="_blank" className="text-xs font-medium text-brand-700 hover:underline">
                Print delivery note →
              </Link>
            </div>
            <DetailSection title="Line items">
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      {hasBatchInfo && <th className="px-3 py-2">Batch</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {selected.lines.map((l, i) => (
                      <tr key={i} className="border-t border-slate-100">
                        <td className="px-3 py-1.5">{variantLabel(l.productVariantId)}</td>
                        <td className="px-3 py-1.5 text-right">{Number(l.qty).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                        {hasBatchInfo && <td className="px-3 py-1.5">{l.batchNumber ?? "—"}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </DetailSection>
          </>
        )}
      </Sheet>
    </>
  );
}
