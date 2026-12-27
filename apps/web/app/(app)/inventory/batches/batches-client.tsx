"use client";

import { useState, useTransition } from "react";
import { Card, EmptyState } from "@erp/ui/card";
import { Select } from "@erp/ui/input";
import { SearchIcon } from "@/components/icons";
import { getBatchesForVariantAction } from "./actions";

interface BatchRow {
  warehouseId: string;
  warehouseName: string;
  batchNumber: string;
  quantity: string;
  averageCost: string;
  expiryDate: string | null;
}

export function BatchesClient({ variants }: { variants: { id: string; label: string }[] }) {
  const [variantId, setVariantId] = useState("");
  const [rows, setRows] = useState<BatchRow[]>([]);
  const [pending, startTransition] = useTransition();
  const [loaded, setLoaded] = useState(false);

  function handleChange(id: string) {
    setVariantId(id);
    setLoaded(false);
    if (!id) {
      setRows([]);
      return;
    }
    startTransition(async () => {
      const data = await getBatchesForVariantAction(id);
      setRows(data);
      setLoaded(true);
    });
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <Card className="mb-4 flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[280px] flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Select value={variantId} onChange={(e) => handleChange(e.target.value)} className="pl-9">
            <option value="">Select an item…</option>
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {!variantId ? (
        <Card>
          <EmptyState icon={<SearchIcon className="h-5 w-5" />} title="Select an item" description="Choose a batch-tracked item to see its batches." />
        </Card>
      ) : pending ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : loaded && rows.length === 0 ? (
        <Card>
          <EmptyState icon={<SearchIcon className="h-5 w-5" />} title="No batches in stock" description="This item has no stock on hand in any batch." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Warehouse</th>
                <th className="px-4 py-2.5">Batch</th>
                <th className="px-4 py-2.5 text-right">Qty</th>
                <th className="px-4 py-2.5 text-right">Avg. cost</th>
                <th className="px-4 py-2.5">Expiry</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const expired = r.expiryDate && r.expiryDate < today;
                return (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="px-4 py-2.5">{r.warehouseName}</td>
                    <td className="px-4 py-2.5 text-slate-600">{r.batchNumber || "—"}</td>
                    <td className="px-4 py-2.5 text-right">{Number(r.quantity).toLocaleString()}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">{Number(r.averageCost).toLocaleString()}</td>
                    <td className={`px-4 py-2.5 ${expired ? "font-medium text-danger-600" : "text-slate-600"}`}>
                      {r.expiryDate ?? "—"}
                      {expired ? " (expired)" : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
