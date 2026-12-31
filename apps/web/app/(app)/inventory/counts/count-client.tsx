"use client";

import { useState, useTransition } from "react";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge, toneForStatus } from "@erp/ui/badge";
import { Button } from "@erp/ui/button";
import { useToast } from "@erp/ui/toast";
import { Sheet, DetailRow, DetailSection } from "@erp/ui/sheet";
import { PlusIcon, ClipboardIcon } from "@/components/icons";
import { StockCountForm } from "./stock-count-form";
import { approveStockCountAction, rejectStockCountAction } from "./actions";

interface StockCount {
  id: string;
  createdAt: string | Date;
  status: string;
  note: string | null;
  createdByUserId: string;
  warehouse: { name: string } | null;
  createdBy: { name: string; email: string } | null;
  lines: {
    id: string;
    systemQuantity: string;
    countedQuantity: string;
    productVariant: { sku: string; name: string } | null;
  }[];
}

interface StockRow {
  warehouseId: string;
  productVariantId: string;
  quantity: number;
}

export function StockCountsClient({
  counts,
  warehouses,
  variants,
  stock,
  canCreate,
  canApprove,
  currentUserId,
}: {
  counts: StockCount[];
  warehouses: { id: string; name: string }[];
  variants: { id: string; label: string }[];
  stock: StockRow[];
  canCreate: boolean;
  canApprove: boolean;
  currentUserId: string;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<StockCount | null>(null);
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  function handleApprove(id: string) {
    startTransition(async () => {
      const result = await approveStockCountAction(id);
      toast(result.error ?? "Stock count approved.", result.error ? "error" : "success");
      if (!result.error) setSelected(null);
    });
  }

  function handleReject(id: string) {
    startTransition(async () => {
      const result = await rejectStockCountAction(id);
      toast(result.error ?? "Stock count rejected.", result.error ? "error" : "success");
      if (!result.error) setSelected(null);
    });
  }

  return (
    <>
      {canCreate && (
        <div className="mb-6 flex justify-end print:hidden">
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
            <PlusIcon className="h-4 w-4" />
            New stock count
          </Button>
        </div>
      )}

      {counts.length === 0 ? (
        <Card>
          <EmptyState icon={<ClipboardIcon className="h-5 w-5" />} title="No stock counts yet." description="Submit one to reconcile physical stock against the system." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Warehouse</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Lines</th>
              </tr>
            </thead>
            <tbody>
              {counts.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => setSelected(c)}
                  className="cursor-pointer border-t border-slate-100 transition-colors hover:bg-slate-50/70"
                >
                  <td className="px-4 py-2.5 text-slate-600">{new Date(c.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{c.warehouse?.name}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={toneForStatus(c.status)}>{c.status}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{c.lines.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New stock count"
        description="Reconcile physical stock against the system."
        icon={<ClipboardIcon className="h-4 w-4" />}
      >
        <StockCountForm warehouses={warehouses} variants={variants} stock={stock} />
      </Sheet>

      <Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        title="Stock count details"
        description={selected ? new Date(selected.createdAt).toLocaleString() : undefined}
        icon={<ClipboardIcon className="h-4 w-4" />}
        width="md"
      >
        {selected && (
          <>
            <DetailSection title="Overview">
              <DetailRow label="Status" value={<Badge tone={toneForStatus(selected.status)}>{selected.status}</Badge>} />
              <DetailRow label="Warehouse" value={selected.warehouse?.name ?? "—"} />
              <DetailRow label="Submitted by" value={selected.createdBy?.name ?? "—"} />
              {selected.note && <DetailRow label="Note" value={selected.note} />}
            </DetailSection>

            {selected.status === "open" && canApprove && (
              <DetailSection title="Approval">
                {selected.createdByUserId === currentUserId ? (
                  <p className="text-sm text-slate-500">
                    Someone other than you must approve this count before the variance posts.
                  </p>
                ) : (
                  <div className="flex gap-2">
                    <Button onClick={() => handleApprove(selected.id)} disabled={pending}>
                      Approve &amp; post variance
                    </Button>
                    <Button variant="outline" onClick={() => handleReject(selected.id)} disabled={pending}>
                      Reject
                    </Button>
                  </div>
                )}
              </DetailSection>
            )}
            <DetailSection title="Line items">
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-right">System qty</th>
                      <th className="px-3 py-2 text-right">Counted qty</th>
                      <th className="px-3 py-2 text-right">Variance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.lines.map((l) => {
                      const variance = Number(l.countedQuantity) - Number(l.systemQuantity);
                      return (
                        <tr key={l.id} className="border-t border-slate-100">
                          <td className="px-3 py-1.5">{l.productVariant?.sku}</td>
                          <td className="px-3 py-1.5 text-right">{Number(l.systemQuantity).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                          <td className="px-3 py-1.5 text-right">{Number(l.countedQuantity).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                          <td className={`px-3 py-1.5 text-right font-medium ${variance !== 0 ? "text-amber-600" : "text-slate-400"}`}>
                            {variance > 0 ? "+" : ""}
                            {variance}
                          </td>
                        </tr>
                      );
                    })}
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
