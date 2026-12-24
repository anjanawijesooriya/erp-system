"use client";

import { useMemo, useState } from "react";
import { Sheet } from "@erp/ui/sheet";
import { Button } from "@erp/ui/button";
import { PackageIcon } from "@/components/icons";
import { buildLabelSheetHtml, printLabelSheetHtml, type LabelFormat } from "@/lib/barcode-labels";
import type { ProductRow } from "./products-client";

export function LabelPrintSheet({
  open,
  onClose,
  products,
}: {
  open: boolean;
  onClose: () => void;
  products: ProductRow[];
}) {
  const [format, setFormat] = useState<LabelFormat>("a4");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  const totalLabels = useMemo(
    () => products.reduce((sum, p) => sum + (quantities[p.id] ?? 1), 0),
    [products, quantities],
  );

  function print() {
    setError(null);
    const items = products.map((p) => ({
      name: p.name,
      price: Number(p.sellingPrice),
      barcodeValue: p.barcode || p.sku,
      quantity: quantities[p.id] ?? 1,
    }));
    const html = buildLabelSheetHtml(items, format);
    if (!printLabelSheetHtml(html)) {
      setError("Allow pop-ups to print the labels.");
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Print barcode labels"
      description="Generate stick-on barcode labels for the selected products."
      icon={<PackageIcon className="h-4 w-4" />}
    >
      <div className="flex h-full flex-col gap-4 p-5">
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Label size</p>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setFormat("a4")}
              className={`flex-1 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                format === "a4" ? "border-brand-500 bg-brand-50 text-brand-800" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className="block font-semibold">A4 sticker sheet</span>
              <span className="block text-xs text-slate-500">Grid of labels on a regular printer</span>
            </button>
            <button
              type="button"
              onClick={() => setFormat("thermal")}
              className={`flex-1 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                format === "thermal" ? "border-brand-500 bg-brand-50 text-brand-800" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className="block font-semibold">Thermal label roll</span>
              <span className="block text-xs text-slate-500">50×25mm, one label per print</span>
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Product</th>
                <th className="w-24 px-3 py-2 text-right">Copies</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-400">{p.barcode || p.sku}</div>
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="number"
                      min={1}
                      value={quantities[p.id] ?? 1}
                      onChange={(e) =>
                        setQuantities((prev) => ({ ...prev, [p.id]: Math.max(1, Number(e.target.value) || 1) }))
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-right text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                    />
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={2} className="px-3 py-8 text-center text-sm text-slate-400">
                    No products selected.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <Button type="button" onClick={print} disabled={products.length === 0} className="w-full">
          Print {totalLabels} label{totalLabels === 1 ? "" : "s"}
        </Button>
      </div>
    </Sheet>
  );
}
