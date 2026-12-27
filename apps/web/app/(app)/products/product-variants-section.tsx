"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Badge } from "@erp/ui/badge";
import { useToast } from "@erp/ui/toast";
import { FormSectionLabel } from "@erp/ui/form";
import { useActionToast } from "@/lib/use-action-toast";
import { addProductVariantAction, setProductVariantActiveAction } from "./actions";
import type { ProductRow } from "./products-client";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

export function ProductVariantsSection({ product, canManage }: { product: ProductRow; canManage: boolean }) {
  const [state, formAction, pending] = useActionState(addProductVariantAction, undefined);
  useActionToast(state, pending, "Variant added.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  function handleToggleActive(variantId: string, isActive: boolean) {
    startTransition(async () => {
      const result = await setProductVariantActiveAction(variantId, isActive);
      toast(result.error ?? "Variant updated.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="px-6 pb-6">
      <FormSectionLabel>Variants</FormSectionLabel>
      <p className="mb-3 -mt-1 text-xs text-slate-400">
        Each variant is its own SKU with its own price, cost and barcode — e.g. a size or colour of this product.
      </p>

      <div className="mb-3 overflow-hidden rounded-lg border border-slate-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Variant</th>
              <th className="px-3 py-2">SKU</th>
              <th className="px-3 py-2 text-right">Price</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {product.variants.map((v) => (
              <tr key={v.id} className="border-t border-slate-100">
                <td className="px-3 py-1.5">
                  {v.name}
                  {v.attributes && (
                    <p className="text-xs text-slate-400">
                      {Object.entries(v.attributes)
                        .map(([k, val]) => `${k}: ${val}`)
                        .join(", ")}
                    </p>
                  )}
                </td>
                <td className="px-3 py-1.5 text-slate-500">{v.sku}</td>
                <td className="px-3 py-1.5 text-right">{Number(v.sellingPrice).toLocaleString()}</td>
                <td className="px-3 py-1.5">
                  <Badge tone={v.isActive ? "accent" : "slate"}>{v.isActive ? "Active" : "Inactive"}</Badge>
                </td>
                <td className="px-3 py-1.5 text-right">
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => handleToggleActive(v.id, !v.isActive)}
                      className="text-xs font-medium text-brand-700 hover:underline"
                    >
                      {v.isActive ? "Deactivate" : "Activate"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canManage && (
        <form action={formAction} className="grid grid-cols-2 gap-2">
          <input type="hidden" name="productId" value={product.id} />
          <div className="col-span-2">
            <input name="name" required placeholder="Variant name, e.g. Red / Large" className={inputClass} />
          </div>
          <input name="sku" required placeholder="SKU" className={inputClass} />
          <input name="barcode" placeholder="Barcode (optional)" className={inputClass} />
          <input name="attributeName" placeholder="Attribute name, e.g. Color (optional)" className={inputClass} />
          <input name="attributeValue" placeholder="Attribute value, e.g. Red (optional)" className={inputClass} />
          <input name="costPrice" type="number" step="0.01" min="0" defaultValue={0} placeholder="Cost price" className={inputClass} />
          <input
            name="sellingPrice"
            type="number"
            step="0.01"
            min="0"
            defaultValue={0}
            placeholder="Selling price"
            className={inputClass}
          />
          <Button type="submit" disabled={pending} variant="outline" className="col-span-2 w-fit">
            {pending ? "Adding..." : "Add variant"}
          </Button>
        </form>
      )}
    </div>
  );
}
