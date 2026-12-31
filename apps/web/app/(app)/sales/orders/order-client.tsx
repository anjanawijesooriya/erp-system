"use client";

import { useState, useTransition } from "react";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge, toneForStatus } from "@erp/ui/badge";
import { Button } from "@erp/ui/button";
import { Sheet, DetailRow, DetailSection } from "@erp/ui/sheet";
import { ConfirmDialog } from "@erp/ui/dialog";
import { useToast } from "@erp/ui/toast";
import { PlusIcon, StoreIcon } from "@/components/icons";
import { SalesOrderForm } from "./order-form";
import { cancelSalesOrderAction, convertSalesOrderToInvoiceAction } from "./actions";

interface Order {
  id: string;
  docNumber: string;
  status: string;
  orderDate: string;
  note: string | null;
  discountPercent: string;
  extraChargeAmount: string;
  customer: { name: string } | null;
  lines: { productVariantId: string; qty: string; unitPrice: string }[];
}

interface Availability {
  productVariantId: string;
  available: number;
}

export function SalesOrdersClient({
  orders,
  branches,
  customers,
  variants,
  availability,
  canCreate,
  canCancel,
  canConvert,
}: {
  orders: Order[];
  branches: { id: string; name: string }[];
  customers: { id: string; label: string }[];
  variants: { id: string; label: string }[];
  availability: Availability[];
  canCreate: boolean;
  canCancel: boolean;
  canConvert: boolean;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Order | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  const variantLabel = (id: string) => variants.find((v) => v.id === id)?.label ?? id;

  function handleCancel() {
    if (!selected) return;
    startTransition(async () => {
      const result = await cancelSalesOrderAction(selected.id);
      if (result?.error) {
        toast(result.error, "error");
      } else {
        toast("Sales order cancelled.", "success");
        setConfirmingCancel(false);
        setSelected(null);
      }
    });
  }

  function handleConvert() {
    if (!selected) return;
    startTransition(async () => {
      const result = await convertSalesOrderToInvoiceAction(selected.id);
      if (result?.error) {
        toast(result.error, "error");
      } else {
        toast("Converted to a sales invoice.", "success");
        setSelected(null);
      }
    });
  }

  return (
    <>
      {canCreate && (
        <div className="mb-6 flex justify-end">
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
            <PlusIcon className="h-4 w-4" />
            New sales order
          </Button>
        </div>
      )}

      {orders.length === 0 ? (
        <Card>
          <EmptyState icon={<StoreIcon className="h-5 w-5" />} title="No sales orders yet." description="Create one once you have a customer and a product." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Doc #</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Order date</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Lines</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => setSelected(o)}
                  className="cursor-pointer border-t border-slate-100 transition-colors hover:bg-slate-50/70"
                >
                  <td className="px-4 py-2.5 font-medium text-slate-900">{o.docNumber}</td>
                  <td className="px-4 py-2.5 text-slate-600">{o.customer?.name}</td>
                  <td className="px-4 py-2.5 text-slate-600">{o.orderDate}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={toneForStatus(o.status)}>{o.status}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{o.lines.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New sales order"
        description="Confirm what a customer is ordering."
        icon={<StoreIcon className="h-4 w-4" />}
      >
        <SalesOrderForm branches={branches} customers={customers} variants={variants} availability={availability} />
      </Sheet>

      <Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.docNumber ?? ""}
        description="Sales order details"
        icon={<StoreIcon className="h-4 w-4" />}
        width="md"
      >
        {selected && (
          <>
            <DetailSection title="Overview">
              <DetailRow label="Status" value={<Badge tone={toneForStatus(selected.status)}>{selected.status}</Badge>} />
              <DetailRow label="Customer" value={selected.customer?.name ?? "—"} />
              <DetailRow label="Order date" value={selected.orderDate} />
              {selected.note && <DetailRow label="Note" value={selected.note} />}
            </DetailSection>
            <DetailSection title="Line items">
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Unit price</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.lines.map((l, i) => (
                      <tr key={i} className="border-t border-slate-100">
                        <td className="px-3 py-1.5">{variantLabel(l.productVariantId)}</td>
                        <td className="px-3 py-1.5 text-right">{Number(l.qty).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                        <td className="px-3 py-1.5 text-right">{Number(l.unitPrice).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="px-3 py-1.5 text-right font-medium">
                          {(Number(l.qty) * Number(l.unitPrice)).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(() => {
                const subtotal = selected.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitPrice), 0);
                const discount = Number(selected.discountPercent);
                const extraCharge = Number(selected.extraChargeAmount);
                const total = Math.max(0, subtotal * (1 - discount / 100) + extraCharge);
                if (discount === 0 && extraCharge === 0) return null;
                return (
                  <div className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-sm">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>{subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Discount</span>
                        <span>{discount}%</span>
                      </div>
                    )}
                    {extraCharge > 0 && (
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Extra charge</span>
                        <span>{extraCharge.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>Total</span>
                      <span>{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                );
              })()}
            </DetailSection>
            <div className="flex gap-2 px-5 py-4">
              {canConvert && selected.status === "open" && (
                <Button onClick={handleConvert} disabled={pending} className="gap-1.5">
                  <PlusIcon className="h-4 w-4" />
                  {pending ? "Converting..." : "Convert to sales invoice"}
                </Button>
              )}
              {canCancel && selected.status === "open" && (
                <Button variant="destructive" onClick={() => setConfirmingCancel(true)}>
                  Cancel sales order
                </Button>
              )}
            </div>
          </>
        )}
      </Sheet>

      <ConfirmDialog
        open={confirmingCancel}
        title="Cancel this sales order?"
        description="This can't be undone. Only possible while no invoice has been billed from it."
        confirmLabel="Cancel order"
        variant="destructive"
        pending={pending}
        onConfirm={handleCancel}
        onCancel={() => setConfirmingCancel(false)}
      />
    </>
  );
}
