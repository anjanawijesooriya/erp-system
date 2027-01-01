"use client";

import { useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Badge } from "@erp/ui/badge";
import { ConfirmDialog } from "@erp/ui/dialog";
import { useToast } from "@erp/ui/toast";
import { FormSectionLabel } from "@erp/ui/form";
import { addProductVariantsAction, deleteProductVariantAction, setProductVariantActiveAction, updateProductVariantPricingAction } from "./actions";
import type { ProductRow } from "./products-client";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

// Same attribute-based generator as the create form ("define Size/Color,
// generate every combination"), kept in sync so adding variants works the
// same way whether the product is brand new or already exists.
function slugify(value: string) {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function generateNumericBarcode() {
  let code = "";
  for (let i = 0; i < 12; i++) code += Math.floor(Math.random() * 10);
  return code;
}

interface AttributeDef {
  name: string;
  values: string;
}
interface GeneratedVariant {
  attributes: Record<string, string>;
  name: string;
  sku: string;
  barcode: string;
  costPrice: string;
  sellingPrice: string;
  openingQuantity: string;
}

export function ProductVariantsSection({
  product,
  canManage,
  canSeeCost,
  warehouses,
}: {
  product: ProductRow;
  canManage: boolean;
  canSeeCost: boolean;
  warehouses: { id: string; label: string }[];
}) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [edits, setEdits] = useState<Record<string, { costPrice: string; sellingPrice: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingVariant, setDeletingVariant] = useState<ProductRow["variants"][number] | null>(null);

  const [attributeDefs, setAttributeDefs] = useState<AttributeDef[]>([{ name: "", values: "" }]);
  const [generatedVariants, setGeneratedVariants] = useState<GeneratedVariant[]>([]);
  const [openingWarehouseId, setOpeningWarehouseId] = useState("");
  const [expanded, setExpanded] = useState(false);

  function updateAttributeDef(index: number, patch: Partial<AttributeDef>) {
    setAttributeDefs((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }
  function addAttributeDef() {
    setAttributeDefs((prev) => [...prev, { name: "", values: "" }]);
  }
  function removeAttributeDef(index: number) {
    setAttributeDefs((prev) => prev.filter((_, i) => i !== index));
  }

  function generateIterations() {
    const defs = attributeDefs
      .map((d) => ({ name: d.name.trim(), values: Array.from(new Set(d.values.split(",").map((v) => v.trim()).filter(Boolean))) }))
      .filter((d) => d.name && d.values.length > 0);
    if (defs.length === 0) return;

    let combos: Record<string, string>[] = [{}];
    for (const def of defs) {
      combos = combos.flatMap((combo) => def.values.map((value) => ({ ...combo, [def.name]: value })));
    }

    setGeneratedVariants(
      combos.map((combo) => {
        const values = Object.values(combo);
        return {
          attributes: combo,
          name: values.join(" / "),
          sku: `${product.sku}-${values.map((v) => slugify(v)).join("-")}`,
          barcode: generateNumericBarcode(),
          costPrice: "0",
          sellingPrice: "0",
          openingQuantity: "",
        };
      }),
    );
  }
  function updateGeneratedVariant(index: number, patch: Partial<GeneratedVariant>) {
    setGeneratedVariants((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }
  function removeGeneratedVariant(index: number) {
    setGeneratedVariants((prev) => prev.filter((_, i) => i !== index));
  }

  function addVariants() {
    const anyQty = generatedVariants.some((v) => Number(v.openingQuantity) > 0);
    if (anyQty && !openingWarehouseId) {
      toast("Select a warehouse to receive the opening stock, or clear the quantity.", "error");
      return;
    }
    startTransition(async () => {
      const result = await addProductVariantsAction(
        product.id,
        generatedVariants.map((v) => ({
          name: v.name,
          sku: v.sku,
          attributes: v.attributes,
          barcode: v.barcode || undefined,
          costPrice: Number(v.costPrice) || 0,
          sellingPrice: Number(v.sellingPrice) || 0,
          openingQuantity: Number(v.openingQuantity) || 0,
        })),
        openingWarehouseId || undefined,
      );
      toast(result.error ?? (generatedVariants.length > 1 ? "Variants added." : "Variant added."), result.error ? "error" : "success");
      if (!result.error) {
        setGeneratedVariants([]);
        setAttributeDefs([{ name: "", values: "" }]);
        setOpeningWarehouseId("");
      }
    });
  }

  function handleToggleActive(variantId: string, isActive: boolean) {
    startTransition(async () => {
      const result = await setProductVariantActiveAction(variantId, isActive);
      toast(result.error ?? "Variant updated.", result.error ? "error" : "success");
    });
  }

  function handleDeleteVariant() {
    if (!deletingVariant) return;
    const variantId = deletingVariant.id;
    startTransition(async () => {
      const result = await deleteProductVariantAction(product.id, variantId);
      setDeletingVariant(null);
      toast(result.error ?? "Variant deleted.", result.error ? "error" : "success");
    });
  }

  function editFor(v: ProductRow["variants"][number]) {
    return edits[v.id] ?? { costPrice: v.costPrice ?? "0", sellingPrice: v.sellingPrice };
  }

  function handleSavePricing(variantId: string) {
    const edit = edits[variantId];
    if (!edit) return;
    setSavingId(variantId);
    startTransition(async () => {
      const result = await updateProductVariantPricingAction(variantId, Number(edit.costPrice) || 0, Number(edit.sellingPrice) || 0);
      setSavingId(null);
      if (!result.error) setEdits((prev) => { const next = { ...prev }; delete next[variantId]; return next; });
      toast(result.error ?? "Variant pricing updated.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="px-6 pb-6">
      <FormSectionLabel>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full items-center justify-between py-0.5 text-left"
        >
          <span>Variants ({product.variants.length})</span>
          <span className="normal-case text-brand-700">{expanded ? "Hide" : "Show"}</span>
        </button>
      </FormSectionLabel>

      {!expanded && (
        <p className="-mt-1 text-xs text-slate-400">
          {product.variants.length} variant{product.variants.length === 1 ? "" : "s"} — click "Show" to manage them.
        </p>
      )}

      {expanded && (
      <>
      <p className="mb-3 -mt-1 text-xs text-slate-400">
        Each variant is its own SKU with its own price, cost and barcode — e.g. a size or colour of this product.
      </p>

      <div className="mb-3 overflow-hidden rounded-lg border border-slate-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Variant</th>
              <th className="px-3 py-2">SKU</th>
              {canSeeCost && <th className="px-3 py-2 text-right">Cost</th>}
              <th className="px-3 py-2 text-right">Price</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {product.variants.map((v) => {
              const edit = editFor(v);
              const dirty = edit.costPrice !== (v.costPrice ?? "0") || edit.sellingPrice !== v.sellingPrice;
              return (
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
                {canSeeCost && (
                  <td className="px-3 py-1.5">
                    {canManage ? (
                      <input
                        value={edit.costPrice}
                        onChange={(e) => setEdits((prev) => ({ ...prev, [v.id]: { ...editFor(v), costPrice: e.target.value } }))}
                        type="number"
                        step="0.01"
                        min="0"
                        className={`${inputClass} py-1 text-right`}
                      />
                    ) : (
                      Number(v.costPrice ?? 0).toLocaleString()
                    )}
                  </td>
                )}
                <td className="px-3 py-1.5">
                  {canManage ? (
                    <input
                      value={edit.sellingPrice}
                      onChange={(e) => setEdits((prev) => ({ ...prev, [v.id]: { ...editFor(v), sellingPrice: e.target.value } }))}
                      type="number"
                      step="0.01"
                      min="0"
                      className={`${inputClass} py-1 text-right`}
                    />
                  ) : (
                    Number(v.sellingPrice).toLocaleString()
                  )}
                </td>
                <td className="px-3 py-1.5">
                  <Badge tone={v.isActive ? "accent" : "slate"}>{v.isActive ? "Active" : "Inactive"}</Badge>
                </td>
                <td className="px-3 py-1.5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    {canManage && dirty && (
                      <button
                        type="button"
                        onClick={() => handleSavePricing(v.id)}
                        disabled={savingId === v.id}
                        className="text-xs font-medium text-success-700 hover:underline"
                      >
                        {savingId === v.id ? "Saving..." : "Save"}
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(v.id, !v.isActive)}
                        className="text-xs font-medium text-brand-700 hover:underline"
                      >
                        {v.isActive ? "Deactivate" : "Activate"}
                      </button>
                    )}
                    {canManage && v.sku !== product.sku && (
                      <button
                        type="button"
                        onClick={() => setDeletingVariant(v)}
                        className="text-xs font-medium text-danger-600 hover:underline"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {canManage && (
        <div className="space-y-3">
          <p className="-mt-1 text-xs text-slate-400">
            Define attributes like Size or Color, generate every combination, then fill in SKU/cost/price per row.
          </p>

          {product.defaultVariantStock > 0 && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              The Default variant currently has {product.defaultVariantStock} unit{product.defaultVariantStock === 1 ? "" : "s"} in stock.
              Adding variants won't move that stock for you — it stays under the Default SKU, which becomes unsellable once real
              variants exist. To avoid double-counting, adjust the Default variant's stock down (e.g. via a stock adjustment) once
              it's been split across the new variants' opening quantities.
            </p>
          )}

          <div className="space-y-2">
            {attributeDefs.map((row, i) => (
              <div key={i} className="flex gap-2">
                <input
                  value={row.name}
                  onChange={(e) => updateAttributeDef(i, { name: e.target.value })}
                  placeholder="Attribute name, e.g. Color"
                  className={inputClass}
                />
                <input
                  value={row.values}
                  onChange={(e) => updateAttributeDef(i, { values: e.target.value })}
                  placeholder="Values, comma-separated, e.g. Red, Blue, Green"
                  className={inputClass}
                />
                {attributeDefs.length > 1 && (
                  <Button type="button" variant="outline" size="sm" onClick={() => removeAttributeDef(i)}>
                    ✕
                  </Button>
                )}
              </div>
            ))}
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={addAttributeDef}>
                + Add another attribute
              </Button>
              <Button type="button" size="sm" onClick={generateIterations}>
                Generate iterations
              </Button>
            </div>
          </div>

          {generatedVariants.length > 0 && (
            <>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[870px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="w-28 px-3 py-2">Variant</th>
                      <th className="w-40 px-3 py-2">SKU</th>
                      <th className="w-36 px-3 py-2">Barcode</th>
                      <th className="w-32 px-3 py-2 text-right">Cost</th>
                      <th className="w-32 px-3 py-2 text-right">Price</th>
                      <th className="w-32 px-3 py-2 text-right">Opening qty</th>
                      <th className="w-16 px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {generatedVariants.map((row, i) => (
                      <tr key={i} className="border-t border-slate-100">
                        <td className="px-3 py-1.5 font-medium text-slate-700">{row.name}</td>
                        <td className="px-3 py-1.5">
                          <input
                            value={row.sku}
                            onChange={(e) => updateGeneratedVariant(i, { sku: e.target.value })}
                            className={`${inputClass} min-w-[140px] py-1.5`}
                          />
                        </td>
                        <td className="px-3 py-1.5">
                          <input
                            value={row.barcode}
                            onChange={(e) => updateGeneratedVariant(i, { barcode: e.target.value })}
                            placeholder="Optional"
                            className={`${inputClass} min-w-[130px] py-1.5`}
                          />
                        </td>
                        <td className="px-3 py-1.5">
                          <input
                            value={row.costPrice}
                            onChange={(e) => updateGeneratedVariant(i, { costPrice: e.target.value })}
                            type="number"
                            step="0.01"
                            min="0"
                            className={`${inputClass} w-32 py-1.5 text-right`}
                          />
                        </td>
                        <td className="px-3 py-1.5">
                          <input
                            value={row.sellingPrice}
                            onChange={(e) => updateGeneratedVariant(i, { sellingPrice: e.target.value })}
                            type="number"
                            step="0.01"
                            min="0"
                            className={`${inputClass} w-32 py-1.5 text-right`}
                          />
                        </td>
                        <td className="px-3 py-1.5">
                          <input
                            value={row.openingQuantity}
                            onChange={(e) => updateGeneratedVariant(i, { openingQuantity: e.target.value })}
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0"
                            className={`${inputClass} w-32 py-1.5 text-right`}
                          />
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => removeGeneratedVariant(i)}
                            className="text-xs font-medium text-danger-600 hover:underline"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {warehouses.length > 0 && (
                <div className="max-w-xs">
                  <label className="mb-1 block text-xs font-medium text-slate-500">
                    Warehouse for opening quantity (optional)
                  </label>
                  <select
                    value={openingWarehouseId}
                    onChange={(e) => setOpeningWarehouseId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">No opening stock to add</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <Button type="button" disabled={pending} onClick={addVariants} className="w-fit">
                {pending ? "Adding..." : generatedVariants.length > 1 ? "Add variants" : "Add variant"}
              </Button>
            </>
          )}
        </div>
      )}
      </>
      )}

      <ConfirmDialog
        open={deletingVariant !== null}
        title={`Delete "${deletingVariant?.name ?? ""}"?`}
        description="This can't be undone. If it's still referenced elsewhere (invoices, stock, etc.) it can't be deleted."
        confirmLabel="Delete"
        variant="destructive"
        pending={pending}
        onConfirm={handleDeleteVariant}
        onCancel={() => setDeletingVariant(null)}
      />
    </div>
  );
}
