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
}: {
  mode: "create" | "edit";
  product?: ProductRow;
  warehouses?: { id: string; label: string }[];
  unitCodes?: string[];
  categories?: { id: string; name: string }[];
  onDone: () => void;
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

  interface NewVariantRow {
    name: string;
    sku: string;
    attributeName: string;
    attributeValue: string;
    costPrice: string;
    sellingPrice: string;
  }
  const [extraVariants, setExtraVariants] = useState<NewVariantRow[]>([]);
  function addVariantRow() {
    setExtraVariants((prev) => [...prev, { name: "", sku: "", attributeName: "", attributeValue: "", costPrice: "0", sellingPrice: "0" }]);
  }
  function updateVariantRow(index: number, patch: Partial<NewVariantRow>) {
    setExtraVariants((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }
  function removeVariantRow(index: number) {
    setExtraVariants((prev) => prev.filter((_, i) => i !== index));
  }
  const additionalVariantsPayload = JSON.stringify(
    extraVariants
      .filter((v) => v.name.trim() && v.sku.trim())
      .map((v) => ({
        name: v.name.trim(),
        sku: v.sku.trim(),
        attributes: v.attributeName.trim() && v.attributeValue.trim() ? { [v.attributeName.trim()]: v.attributeValue.trim() } : undefined,
        costPrice: v.costPrice,
        sellingPrice: v.sellingPrice,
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

  return (
    <form action={formAction} className="flex h-full flex-col">
      {mode === "edit" && product && <input type="hidden" name="productId" value={product.id} />}
      {mode === "create" && <input type="hidden" name="additionalVariants" value={additionalVariantsPayload} />}
      <FormBody>
      <div className="col-span-2">
        <Label>Product name</Label>
        <input name="name" required defaultValue={product?.name} className={inputClass} />
      </div>
      <div>
        <Label>SKU / code</Label>
        {mode === "edit" ? (
          <input value={product?.sku} disabled className={`${inputClass} bg-slate-50 text-slate-500`} />
        ) : (
          <input name="sku" required placeholder="PROD-0001" className={inputClass} />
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
        <input name="barcode" defaultValue={product?.barcode ?? ""} className={inputClass} />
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
              This product is created with a "Default" variant using the SKU and pricing above. Add more here for extra
              sizes/colours — e.g. "Red / Large" — or add them later from the product's edit page.
            </p>
            {extraVariants.map((row, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-6">
                <input
                  value={row.name}
                  onChange={(e) => updateVariantRow(i, { name: e.target.value })}
                  placeholder="Variant name, e.g. Red / Large"
                  className={`${inputClass} col-span-2`}
                />
                <input
                  value={row.sku}
                  onChange={(e) => updateVariantRow(i, { sku: e.target.value })}
                  placeholder="SKU"
                  className={inputClass}
                />
                <input
                  value={row.attributeName}
                  onChange={(e) => updateVariantRow(i, { attributeName: e.target.value })}
                  placeholder="Attribute, e.g. Color"
                  className={inputClass}
                />
                <input
                  value={row.attributeValue}
                  onChange={(e) => updateVariantRow(i, { attributeValue: e.target.value })}
                  placeholder="Value, e.g. Red"
                  className={inputClass}
                />
                <div className="flex gap-2">
                  <input
                    value={row.sellingPrice}
                    onChange={(e) => updateVariantRow(i, { sellingPrice: e.target.value })}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Price"
                    className={inputClass}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={() => removeVariantRow(i)}>
                    ✕
                  </Button>
                </div>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={addVariantRow}>
              + Add variant
            </Button>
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
              <option value="">— No opening stock —</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Quantity</Label>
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
      <FormFooter>
        <Button type="submit" disabled={pending} className="gap-1.5">
          <PlusIcon className="h-4 w-4" />
          {pending ? "Saving..." : mode === "edit" ? "Save product" : "Add product"}
        </Button>
      </FormFooter>
    </form>
  );
}
