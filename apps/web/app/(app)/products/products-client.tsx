"use client";

import { useMemo, useState, useTransition } from "react";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { Button } from "@erp/ui/button";
import { ConfirmDialog } from "@erp/ui/dialog";
import { Pagination } from "@erp/ui/pagination";
import { Sheet } from "@erp/ui/sheet";
import { FormFooter } from "@erp/ui/form";
import { useToast } from "@erp/ui/toast";
import { PlusIcon, PackageIcon, PrinterIcon, SearchIcon } from "@/components/icons";
import { ImportForm } from "@/components/import-form";
import { ProductForm } from "./product-form";
import { ProductVariantsSection } from "./product-variants-section";
import { deleteProductAction, importProductsAction } from "./actions";
import { LabelPrintSheet } from "./label-print-sheet";

export interface ProductVariantRow {
  id: string;
  sku: string;
  name: string;
  attributes: Record<string, string> | null;
  barcode: string | null;
  costPrice: string | null;
  sellingPrice: string;
  isActive: boolean;
}

export interface ProductRow {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  image: string | null;
  tracksBatches: boolean;
  isActive: boolean;
  costPrice: string | null;
  sellingPrice: string;
  barcode: string | null;
  categoryId: string | null;
  categoryName: string | null;
  itemType: "stock" | "service";
  variants: ProductVariantRow[];
  defaultVariantStock: number;
}

const PAGE_SIZE = 8;

function downloadProductsCsv(rows: ProductRow[]) {
  const header = ["SKU", "Name", "Category", "Item type", "Cost price", "Selling price", "Barcode", "Status"];
  const lines = rows.map((p) =>
    [
      p.sku,
      p.name,
      p.categoryName ?? "",
      p.itemType,
      p.costPrice ?? "",
      p.sellingPrice,
      p.barcode ?? "",
      p.isActive ? "Active" : "Inactive",
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(","),
  );
  const csv = [header.join(","), ...lines].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `products-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function ProductsClient({
  products,
  canSeeCost,
  canManage,
  warehouses,
  unitCodes,
  categories,
}: {
  products: ProductRow[];
  canSeeCost: boolean;
  canManage: boolean;
  warehouses: { id: string; label: string }[];
  unitCodes: string[];
  categories: { id: string; name: string }[];
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editPending, setEditPending] = useState(false);
  // Hold only the id, not a snapshot of the row — a server action (adding a
  // variant, toggling it, editing its price) revalidates the page and hands
  // this component a fresh `products` array, and re-deriving from it here
  // keeps the open sheet in sync instead of showing stale pre-edit values.
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId ? (products.find((p) => p.id === editingId) ?? null) : null;
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "active">("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [labelSheetOpen, setLabelSheetOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function deleteProduct() {
    if (!deletingId) return;
    const id = deletingId;
    startTransition(async () => {
      const result = await deleteProductAction(id);
      setDeletingId(null);
      toast(result.error ?? "Product deleted — it's in the recycle bin for 30 days.", result.error ? "error" : "success");
    });
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (activeFilter === "active" && !p.isActive) return false;
      if (search) {
        const q = search.toLowerCase();
        if (
          !p.name.toLowerCase().includes(q) &&
          !p.sku.toLowerCase().includes(q) &&
          !(p.barcode ?? "").toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [products, search, activeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageSafe = Math.min(page, totalPages);
  const pageRows = filtered.slice((pageSafe - 1) * PAGE_SIZE, pageSafe * PAGE_SIZE);

  function updateFilter(fn: () => void) {
    fn();
    setPage(1);
  }

  function marginFor(p: ProductRow) {
    const cost = Number(p.costPrice ?? 0);
    const price = Number(p.sellingPrice);
    if (cost <= 0 || price <= 0) return null;
    return ((price - cost) / price) * 100;
  }

  return (
    <>
      {canManage && (
        <div className="mb-6 flex flex-col gap-3 print:hidden">
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => window.print()} className="gap-1.5">
              <PrinterIcon className="h-3.5 w-3.5" />
              Print
            </Button>
            <Button variant="outline" onClick={() => downloadProductsCsv(filtered)}>
              Export CSV
            </Button>
            <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
              <PlusIcon className="h-4 w-4" />
              Add product
            </Button>
          </div>
          <ImportForm
            action={importProductsAction}
            columnsHint="sku, name, description, baseUomCode, costPrice, sellingPrice, barcode, tracksBatches"
          />
        </div>
      )}

      <Card className="mb-4 flex flex-wrap items-center gap-3 p-4 print:hidden">
        <div className="relative min-w-[240px] flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => updateFilter(() => setSearch(e.target.value))}
            placeholder="Search by name, SKU or barcode…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
        </div>
        <select
          value={activeFilter}
          onChange={(e) => updateFilter(() => setActiveFilter(e.target.value as "all" | "active"))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          <option value="all">Active &amp; inactive</option>
          <option value="active">Active only</option>
        </select>
      </Card>

      {selected.size > 0 && (
        <Card className="mb-4 flex items-center justify-between p-3 print:hidden">
          <span className="text-sm font-medium text-slate-700">{selected.size} selected</span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button type="button" size="sm" onClick={() => setLabelSheetOpen(true)}>
              Print barcode labels
            </Button>
          </div>
        </Card>
      )}

      {products.length === 0 ? (
        <Card>
          <EmptyState icon={<PackageIcon className="h-5 w-5" />} title="No products yet." description="Add one to start selling." />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={<SearchIcon className="h-5 w-5" />} title="No matching products." description="Try a different search or filter." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="w-8 px-4 py-2.5">
                  <input
                    type="checkbox"
                    checked={pageRows.length > 0 && pageRows.every((p) => selected.has(p.id))}
                    onChange={(e) => {
                      setSelected((prev) => {
                        const next = new Set(prev);
                        for (const p of pageRows) {
                          if (e.target.checked) next.add(p.id);
                          else next.delete(p.id);
                        }
                        return next;
                      });
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                </th>
                <th className="px-4 py-2.5">Product</th>
                {canSeeCost && <th className="px-4 py-2.5 text-right">Cost</th>}
                <th className="px-4 py-2.5 text-right">Price</th>
                {canSeeCost && <th className="px-4 py-2.5 text-right">Margin</th>}
                <th className="px-4 py-2.5">Status</th>
                {canManage && <th className="px-4 py-2.5" />}
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => {
                const margin = marginFor(p);
                const onCurrentPage = i >= (pageSafe - 1) * PAGE_SIZE && i < pageSafe * PAGE_SIZE;
                return (
                  <tr
                    key={p.id}
                    onClick={() => canManage && setEditingId(p.id)}
                    className={`border-t border-slate-100 transition-colors hover:bg-slate-50/70 ${canManage ? "cursor-pointer" : ""} ${onCurrentPage ? "" : "hidden print:table-row"}`}
                  >
                    <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelect(p.id)} />
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        {p.image ? (
                          // eslint-disable-next-line @next/next/no-img-element -- data URI, not a static/remote asset Next's image optimizer can handle
                          <img src={p.image} alt="" className="h-9 w-9 flex-shrink-0 rounded-lg object-cover" />
                        ) : (
                          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-slate-100">
                            <PackageIcon className="h-4 w-4 text-slate-300" />
                          </span>
                        )}
                        <div>
                          <div className="font-semibold text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-400">{p.sku}</div>
                        </div>
                      </div>
                    </td>
                    {canSeeCost && (
                      <td className="px-4 py-2.5 text-right text-slate-600">{Number(p.costPrice) > 0 ? Number(p.costPrice).toLocaleString() : "—"}</td>
                    )}
                    <td className="px-4 py-2.5 text-right font-medium text-slate-900">{Number(p.sellingPrice).toLocaleString()}</td>
                    {canSeeCost && (
                      <td className={`px-4 py-2.5 text-right font-medium ${margin === null ? "text-slate-400" : "text-success-700"}`}>
                        {margin === null ? "—" : `${margin.toFixed(1)}%`}
                      </td>
                    )}
                    <td className="px-4 py-2.5">
                      <Badge tone={p.isActive ? "accent" : "slate"}>{p.isActive ? "Active" : "Inactive"}</Badge>
                    </td>
                    {canManage && (
                      <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        {p.isActive && (
                          <button
                            type="button"
                            onClick={() => setDeletingId(p.id)}
                            className="text-xs font-semibold text-danger-600 hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="print:hidden">
            <Pagination
              page={pageSafe}
              totalPages={totalPages}
              onChange={setPage}
              summary={`Showing ${(pageSafe - 1) * PAGE_SIZE + 1}–${Math.min(pageSafe * PAGE_SIZE, filtered.length)} of ${filtered.length}`}
            />
          </div>
        </Card>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New product"
        description="Define a product or service once — used across invoices, POS and purchase orders."
        icon={<PackageIcon className="h-4 w-4" />}
        width="xl"
      >
        <ProductForm mode="create" warehouses={warehouses} unitCodes={unitCodes} categories={categories} onDone={() => setCreateOpen(false)} />
      </Sheet>

      <Sheet
        open={!!editing}
        onClose={() => setEditingId(null)}
        title={editing?.name ?? ""}
        description="Edit product details and pricing."
        icon={<PackageIcon className="h-4 w-4" />}
        width="xl"
      >
        {editing && (
          <div className="flex h-full flex-col">
            <div className="flex-1 overflow-y-auto">
              <ProductForm
                key={editing.id}
                mode="edit"
                product={editing}
                categories={categories}
                onDone={() => setEditingId(null)}
                onPendingChange={setEditPending}
              />
              {editing.itemType === "stock" && (
                <ProductVariantsSection product={editing} canManage={canManage} canSeeCost={canSeeCost} warehouses={warehouses} />
              )}
            </div>
            <FormFooter>
              <Button type="submit" form="edit-product-form" disabled={editPending} className="gap-1.5">
                <PlusIcon className="h-4 w-4" />
                {editPending ? "Saving..." : "Save product"}
              </Button>
            </FormFooter>
          </div>
        )}
      </Sheet>

      <LabelPrintSheet
        open={labelSheetOpen}
        onClose={() => setLabelSheetOpen(false)}
        products={products.filter((p) => selected.has(p.id))}
      />

      <ConfirmDialog
        open={deletingId !== null}
        title="Delete this product?"
        description="It moves to the recycle bin for 30 days — restore it from Settings, or it's purged automatically after that."
        confirmLabel="Delete"
        variant="destructive"
        pending={pending}
        onConfirm={deleteProduct}
        onCancel={() => setDeletingId(null)}
      />
    </>
  );
}
