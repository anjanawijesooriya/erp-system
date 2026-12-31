"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@erp/ui/button";
import { Label, Select } from "@erp/ui/input";
import { FormBody, FormFooter, FormSectionLabel } from "@erp/ui/form";
import { useToast } from "@erp/ui/toast";
import { PlusIcon } from "@/components/icons";
import { createCategoryAction, createProductAction, updateProductAction } from "./actions";
import type { ProductRow } from "./products-client";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

export function ProductForm({
  mode,
  product,
  warehouses = [],
  unitCodes = [],
  categories = [],
  onDone,
  onPendingChange,
}: {
  mode: "create" | "edit";
  product?: ProductRow;
  warehouses?: { id: string; label: string }[];
  unitCodes?: string[];
  categories?: { id: string; name: string }[];
  onDone: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const action = mode === "edit" ? updateProductAction : createProductAction;
  const [state, formAction, pending] = useActionState(action, undefined);
  const toast = useToast();
  const wasPending = useRef(false);

  const [categoryList, setCategoryList] = useState(categories);
  const [categoryChoice, setCategoryChoice] = useState(product?.categoryId ?? "");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const isNewCategory = categoryChoice === "__new__";

  async function handleCreateCategory() {
    const name = newCategoryName.trim();
    if (!name) return;
    setCreatingCategory(true);
    const result = await createCategoryAction(name);
    setCreatingCategory(false);
    if ("error" in result) {
      toast(result.error, "error");
      return;
    }
    setCategoryList((prev) => [...prev, result]);
    setCategoryChoice(result.id);
    setNewCategoryName("");
  }

  const [itemType, setItemType] = useState<"stock" | "service">(product?.itemType ?? "stock");
  const [costPrice, setCostPrice] = useState(product?.costPrice ?? "0");
  const [sellingPrice, setSellingPrice] = useState(product?.sellingPrice ?? "0");
  const [unitChoice, setUnitChoice] = useState(unitCodes[0] ?? "PCS");
  const isCustomUnit = unitChoice === "__custom__";

  // SKU auto-generates from the product name (letters + numbers, like
  // AsipBook's "Product Code"); barcode auto-generates as a numeric code
  // (most barcode symbologies — EAN/UPC — are digits-only, unlike a SKU).
  // Either stops following its source once the tenant edits it by hand.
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
  const [imagePreview, setImagePreview] = useState<string | null>(product?.image ?? null);
  const [removeImage, setRemoveImage] = useState(false);
  function handleImageChange(file: File | undefined) {
    setRemoveImage(false);
    if (!file) {
      setImagePreview(product?.image ?? null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  const [name, setName] = useState(product?.name ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [skuTouched, setSkuTouched] = useState(mode === "edit");
  const [barcode, setBarcode] = useState(product?.barcode ?? "");
  const [barcodeTouched, setBarcodeTouched] = useState(mode === "edit");

  function handleNameChange(value: string) {
    setName(value);
    if (mode === "edit") return;
    if (!skuTouched) setSku(slugify(value));
    if (!barcodeTouched && !barcode && value.trim()) setBarcode(generateNumericBarcode());
  }
  function handleSkuChange(value: string) {
    setSku(value);
    setSkuTouched(true);
  }
  function handleBarcodeChange(value: string) {
    setBarcode(value);
    setBarcodeTouched(true);
  }

  // Attribute-based variant generator, matching AsipBook: define one or more
  // attributes (e.g. Color: Red, Blue) and generate every combination as a
  // variant row, each with its own auto-built SKU/name — no manual SKU entry
  // per variant. Generating again replaces the preview with a fresh set.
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
  const [attributeDefs, setAttributeDefs] = useState<AttributeDef[]>([{ name: "", values: "" }]);
  const [generatedVariants, setGeneratedVariants] = useState<GeneratedVariant[]>([]);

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

    const baseSku = sku.trim() || "SKU";
    setGeneratedVariants(
      combos.map((combo) => {
        const values = Object.values(combo);
        return {
          attributes: combo,
          name: values.join(" / "),
          sku: `${baseSku}-${values.map((v) => slugify(v)).join("-")}`,
          barcode: generateNumericBarcode(),
          costPrice,
          sellingPrice,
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

  const additionalVariantsPayload = JSON.stringify(
    generatedVariants.map((v) => ({
      name: v.name,
      sku: v.sku,
      attributes: v.attributes,
      barcode: v.barcode || undefined,
      costPrice: v.costPrice,
      sellingPrice: v.sellingPrice,
      openingQuantity: v.openingQuantity || 0,
    })),
  );

  const cost = Number(costPrice) || 0;
  const price = Number(sellingPrice) || 0;
  const margin = cost > 0 && price > 0 ? ((price - cost) / price) * 100 : null;

  useEffect(() => {
    if (pending) {
      wasPending.current = true;
      return;
    }
    if (!wasPending.current) return;
    wasPending.current = false;

    if (state?.error) {
      toast(state.error, "error");
    } else {
      toast(mode === "edit" ? "Product updated." : "Product added.", "success");
      onDone();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  useEffect(() => {
    onPendingChange?.(pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const fd = new FormData(e.currentTarget);
    const warehouseId = fd.get("openingWarehouseId");
    const baseQty = Number(fd.get("openingQuantity") || 0);
    const anyVariantQty = generatedVariants.some((v) => Number(v.openingQuantity) > 0);
    if (!warehouseId && (baseQty > 0 || anyVariantQty)) {
      e.preventDefault();
      toast("Select a warehouse to receive the opening stock, or clear the quantity.", "error");
    }
  }

  return (
    <form
      id={mode === "edit" ? "edit-product-form" : undefined}
      action={formAction}
      onSubmit={handleSubmit}
      className={`flex flex-col ${mode === "create" ? "h-full" : ""}`}
    >
      {mode === "edit" && product && <input type="hidden" name="productId" value={product.id} />}
      {mode === "create" && <input type="hidden" name="additionalVariants" value={additionalVariantsPayload} />}
      <FormBody>
      <div className="col-span-3 flex items-start gap-4">
        {imagePreview ? (
          // eslint-disable-next-line @next/next/no-img-element -- data URI, not a static/remote asset Next's image optimizer can handle
          <img src={imagePreview} alt="" className="h-20 w-20 flex-shrink-0 rounded-lg border border-slate-200 object-cover" />
        ) : (
          <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-400">
            No image
          </span>
        )}
        <div className="flex-1">
          <Label>Product image (optional)</Label>
          <input
            type="file"
            name="image"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => handleImageChange(e.target.files?.[0])}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
          />
          <p className="mt-1 text-xs text-slate-400">JPG, PNG, WEBP or GIF, up to 2MB.</p>
          {mode === "edit" && product?.image && imagePreview && !removeImage && (
            <button
              type="button"
              onClick={() => {
                setImagePreview(null);
                setRemoveImage(true);
              }}
              className="mt-1.5 text-xs font-medium text-danger-600 hover:underline"
            >
              Remove image
            </button>
          )}
          {mode === "edit" && <input type="hidden" name="removeImage" value={removeImage ? "true" : "false"} />}
        </div>
      </div>

      <div className="col-span-2">
        <Label>Product name</Label>
        <input name="name" required value={name} onChange={(e) => handleNameChange(e.target.value)} className={inputClass} />
      </div>
      <div>
        <Label>SKU / code</Label>
        {mode === "edit" ? (
          <input value={product?.sku} disabled className={`${inputClass} bg-slate-50 text-slate-500`} />
        ) : (
          <input
            name="sku"
            required
            value={sku}
            onChange={(e) => handleSkuChange(e.target.value)}
            placeholder="Auto-filled from the name"
            className={inputClass}
          />
        )}
      </div>

      {mode === "create" && (
        <div>
          <Label>Base unit code</Label>
          <Select value={unitChoice} onChange={(e) => setUnitChoice(e.target.value)}>
            {unitCodes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
            <option value="__custom__">+ New unit…</option>
          </Select>
          {isCustomUnit ? (
            <input
              key="custom"
              name="baseUomCode"
              required
              autoFocus
              placeholder="e.g. BAG"
              className={`${inputClass} mt-2`}
            />
          ) : (
            <input key="picked" type="hidden" name="baseUomCode" value={unitChoice} />
          )}
        </div>
      )}
      <div className="col-span-3">
        <Label>Item type</Label>
        <div className="flex gap-4 text-sm text-slate-700">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="itemType"
              value="stock"
              checked={itemType === "stock"}
              onChange={() => setItemType("stock")}
              className="h-4 w-4 accent-brand-700"
            />
            Stock item (tracked inventory)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="itemType"
              value="service"
              checked={itemType === "service"}
              onChange={() => setItemType("service")}
              className="h-4 w-4 accent-brand-700"
            />
            Service (no stock — a fee, labour, consultation)
          </label>
        </div>
      </div>
      <div className="col-span-2">
        <Label>Barcode (optional)</Label>
        {mode === "edit" ? (
          <input name="barcode" defaultValue={product?.barcode ?? ""} className={inputClass} />
        ) : (
          <input
            name="barcode"
            value={barcode}
            onChange={(e) => handleBarcodeChange(e.target.value)}
            placeholder="Auto-generated"
            className={inputClass}
          />
        )}
      </div>
      <div className="col-span-3">
        <Label>Category (optional)</Label>
        <Select value={categoryChoice} onChange={(e) => setCategoryChoice(e.target.value)}>
          <option value="">No category</option>
          {categoryList.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="__new__">+ New category…</option>
        </Select>
        {isNewCategory ? (
          <div className="mt-2 flex gap-2">
            <input
              autoFocus
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="e.g. Clothing & Apparel"
              className={inputClass}
            />
            <Button type="button" variant="outline" disabled={creatingCategory || !newCategoryName.trim()} onClick={handleCreateCategory}>
              {creatingCategory ? "Adding..." : "Add"}
            </Button>
          </div>
        ) : (
          <input type="hidden" name="categoryId" value={categoryChoice} />
        )}
      </div>

      <FormSectionLabel>Pricing</FormSectionLabel>
      <div>
        <Label>Cost price</Label>
        <input
          name="costPrice"
          type="number"
          step="0.01"
          min="0"
          value={costPrice}
          onChange={(e) => setCostPrice(e.target.value)}
          className={inputClass}
        />
      </div>
      <div>
        <Label>Selling price</Label>
        <input
          name="sellingPrice"
          type="number"
          step="0.01"
          min="0"
          value={sellingPrice}
          onChange={(e) => setSellingPrice(e.target.value)}
          className={inputClass}
        />
      </div>
      <div>
        <Label>Margin</Label>
        <input
          disabled
          value={margin === null ? "—" : `${margin.toFixed(1)}%`}
          className={`${inputClass} bg-slate-50 font-semibold text-success-700`}
        />
      </div>

      {itemType === "stock" && mode === "create" && (
        <>
          <FormSectionLabel>Variants (optional)</FormSectionLabel>
          <div className="col-span-3 space-y-3">
            <p className="-mt-1 text-xs text-slate-400">
              This product is created with a "Default" variant using the SKU and pricing above. To add more, define
              attributes like Size or Color, generate every combination, then fill in cost/price per row — SKUs are
              built for you. Set an opening quantity per row to stock it immediately (uses the warehouse picked
              below).
            </p>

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
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[910px] text-left text-sm">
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
            )}
          </div>
        </>
      )}

      {itemType === "stock" && (
        <>
          <FormSectionLabel>Inventory tracking</FormSectionLabel>
          <div className="col-span-3">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                name="tracksBatches"
                value="true"
                defaultChecked={product?.tracksBatches ?? false}
                className="h-4 w-4 accent-brand-700"
              />
              Track batch number &amp; expiry for this item
            </label>
          </div>
        </>
      )}

      {itemType === "stock" && mode === "create" && warehouses.length > 0 && (
        <>
          <FormSectionLabel>Initial stock (optional)</FormSectionLabel>
          <div>
            <Label>Warehouse</Label>
            <select name="openingWarehouseId" className={inputClass} defaultValue="">
              <option value="">No opening stock to add</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>{generatedVariants.length > 0 ? "Default variant quantity" : "Quantity"}</Label>
            <input name="openingQuantity" type="number" step="0.01" min="0" placeholder="0" className={inputClass} />
          </div>
        </>
      )}

      {mode === "edit" && (
        <div className="col-span-3">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              name="isActive"
              value="true"
              defaultChecked={product?.isActive ?? true}
              className="h-4 w-4 accent-brand-700"
            />
            Active (visible for sale and purchasing)
          </label>
        </div>
      )}

      <div className="col-span-3">
        <Label>Description (optional)</Label>
        <textarea
          name="description"
          rows={3}
          defaultValue={product?.description ?? ""}
          className={`${inputClass} resize-none py-2.5`}
          placeholder="Internal notes or customer-facing description…"
        />
      </div>
      </FormBody>
      {mode === "create" && (
        <FormFooter>
          <Button type="submit" disabled={pending} className="gap-1.5">
            <PlusIcon className="h-4 w-4" />
            {pending ? "Saving..." : "Add product"}
          </Button>
        </FormFooter>
      )}
    </form>
  );
}
