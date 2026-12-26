"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Select } from "@erp/ui/input";
import { Badge } from "@erp/ui/badge";
import { checkoutPosSaleAction, closeRegisterAction, discardHeldSaleAction, holdSaleAction, resumeHeldSaleAction } from "./actions";
import { OpenRegisterForm } from "./open-register-form";
import { RegisterStatusBar } from "./register-status-bar";
import type { PosVariantOption } from "@/lib/pos-options";
import { useBarcodeScan } from "@/lib/use-barcode-scan";
import { buildReceiptHtml, printReceiptHtml, type ReceiptPrintItem } from "@/lib/receipt-print";

interface StockRow {
  warehouseId: string;
  productVariantId: string;
  quantity: string;
}

interface CartLine {
  productVariantId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
}

const CARD_COLORS = [
  "bg-brand-50 text-brand-700",
  "bg-accent-50 text-accent-700",
  "bg-amber-50 text-amber-700",
  "bg-rose-50 text-rose-700",
  "bg-violet-50 text-violet-700",
  "bg-cyan-50 text-cyan-700",
  "bg-orange-50 text-orange-700",
];

function colorFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return CARD_COLORS[hash % CARD_COLORS.length];
}

interface HeldSale {
  id: string;
  cart: CartLine[];
  customerId: string;
  method: "cash" | "bank" | "cheque";
  tendered: string;
  overallDiscountPercent: number;
  createdAt: string;
}

const MAX_HELD_SALES = 5;

interface CompletedSale {
  docNumber: string;
  total: number;
  method: "cash" | "bank" | "cheque";
  amountTendered: number | null;
  customerName: string | null;
  items: ReceiptPrintItem[];
  completedAt: string;
}

export function PosTerminal({
  branches,
  warehouses,
  customers,
  variants,
  stock,
  shopName,
  shopAddress,
  shopPhone,
  openSession,
  initialHeldSales,
}: {
  branches: { id: string; name: string }[];
  warehouses: { id: string; name: string }[];
  customers: { id: string; label: string }[];
  variants: PosVariantOption[];
  stock: StockRow[];
  shopName: string;
  shopAddress?: string | null;
  shopPhone?: string | null;
  openSession: { id: string; openingBalance: string; openedAt: string; openedByName: string } | null;
  initialHeldSales: HeldSale[];
}) {
  const [branchId] = useState(branches[0]?.id ?? "");
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [customerId, setCustomerId] = useState("");
  const [method, setMethod] = useState<"cash" | "bank" | "cheque">("cash");
  const [tendered, setTendered] = useState("");
  const [overallDiscountPercent, setOverallDiscountPercent] = useState(0);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [heldSales, setHeldSales] = useState<HeldSale[]>(initialHeldSales);
  const [heldError, setHeldError] = useState<string | null>(null);
  const [heldPending, startHeldTransition] = useTransition();
  const [completedSale, setCompletedSale] = useState<CompletedSale | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [closeSummary, setCloseSummary] = useState<{ expected: string; counted: string; variance: string } | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [closePending, startCloseTransition] = useTransition();

  function closeRegister(formData: FormData) {
    setCloseError(null);
    startCloseTransition(async () => {
      const result = await closeRegisterAction(undefined, formData);
      if (result.error) {
        setCloseError(result.error);
        return;
      }
      if (result.expected !== undefined && result.counted !== undefined && result.variance !== undefined) {
        setCloseSummary({ expected: result.expected, counted: result.counted, variance: result.variance });
      }
    });
  }

  const filteredVariants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return variants;
    return variants.filter((v) => v.name.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q));
  }, [search, variants]);

  const stockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of stock) {
      if (row.warehouseId === warehouseId) map.set(row.productVariantId, Number(row.quantity));
    }
    return map;
  }, [stock, warehouseId]);

  const subtotalAfterLineDiscounts = useMemo(
    () => cart.reduce((sum, l) => sum + l.quantity * l.unitPrice * (1 - l.discountPercent / 100), 0),
    [cart],
  );
  const total = useMemo(
    () => subtotalAfterLineDiscounts * (1 - overallDiscountPercent / 100),
    [subtotalAfterLineDiscounts, overallDiscountPercent],
  );
  const itemCount = useMemo(() => cart.reduce((sum, l) => sum + l.quantity, 0), [cart]);
  const tenderedAmount = tendered.trim() === "" ? null : Number(tendered);
  const change = tenderedAmount !== null ? tenderedAmount - total : null;
  const tenderedTooLow = method === "cash" && tenderedAmount !== null && tenderedAmount < total;

  function addToCart(variant: PosVariantOption) {
    const available = stockMap.get(variant.id) ?? 0;
    if (available <= 0) {
      setScanError(`${variant.name} is out of stock.`);
      return;
    }
    setScanError(null);
    setCompletedSale(null);
    setCart((prev) => {
      const existing = prev.find((l) => l.productVariantId === variant.id);
      if (existing) {
        if (existing.quantity + 1 > available) {
          setScanError(`Only ${available} of ${variant.name} in stock.`);
          return prev;
        }
        return prev.map((l) => (l.productVariantId === variant.id ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        { productVariantId: variant.id, name: variant.name, sku: variant.sku, quantity: 1, unitPrice: Number(variant.sellingPrice), discountPercent: 0 },
      ];
    });
  }

  const handleBarcodeScan = useCallback(
    (code: string) => {
      const match = variants.find((v) => v.sku.toLowerCase() === code.toLowerCase());
      if (!match) {
        setScanError(`No product found for barcode: ${code}`);
        return;
      }
      addToCart(match);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [variants, stockMap],
  );
  useBarcodeScan(handleBarcodeScan, { enabled: !!openSession });

  function clearCart() {
    setCart([]);
    setTendered("");
    setOverallDiscountPercent(0);
    setCompletedSale(null);
    setError(null);
  }

  function holdSale() {
    if (cart.length === 0) return;
    if (heldSales.length >= MAX_HELD_SALES) {
      setHeldError(`You can hold up to ${MAX_HELD_SALES} sales at once — resume or discard one first.`);
      return;
    }
    setHeldError(null);
    const formData = new FormData();
    formData.set("branchId", branchId);
    if (customerId) formData.set("customerId", customerId);
    formData.set("method", method);
    if (tendered) formData.set("tendered", tendered);
    formData.set("overallDiscountPercent", String(overallDiscountPercent));
    formData.set("cart", JSON.stringify(cart));
    startHeldTransition(async () => {
      const result = await holdSaleAction(undefined, formData);
      if (result.error || !result.id) {
        setHeldError(result.error ?? "Failed to hold sale");
        return;
      }
      setHeldSales((prev) => [
        ...prev,
        { id: result.id!, cart, customerId, method, tendered, overallDiscountPercent, createdAt: new Date().toISOString() },
      ]);
    });
    setCart([]);
    setTendered("");
    setOverallDiscountPercent(0);
    setCustomerId("");
    setCompletedSale(null);
    setError(null);
  }

  function resumeSale(heldId: string) {
    if (cart.length > 0) {
      setError("Clear or hold the current sale before resuming another.");
      return;
    }
    setHeldError(null);
    startHeldTransition(async () => {
      try {
        const held = await resumeHeldSaleAction(heldId);
        setCart(held.cart);
        setCustomerId(held.customerId);
        setMethod(held.method);
        setTendered(held.tendered);
        setOverallDiscountPercent(held.overallDiscountPercent);
        setHeldSales((prev) => prev.filter((h) => h.id !== heldId));
        setCompletedSale(null);
        setError(null);
      } catch (err) {
        setHeldError(err instanceof Error ? err.message : "Failed to resume held sale");
      }
    });
  }

  function setLineDiscount(productVariantId: string, discountPercent: number) {
    const clamped = Number.isFinite(discountPercent) ? Math.min(100, Math.max(0, discountPercent)) : 0;
    setCart((prev) => prev.map((l) => (l.productVariantId === productVariantId ? { ...l, discountPercent: clamped } : l)));
  }

  function discardHeldSale(heldId: string) {
    setHeldSales((prev) => prev.filter((h) => h.id !== heldId));
    startHeldTransition(async () => {
      await discardHeldSaleAction(heldId);
    });
  }

  function setQuantity(productVariantId: string, quantity: number) {
    if (quantity <= 0) {
      removeLine(productVariantId);
      return;
    }
    setCart((prev) => prev.map((l) => (l.productVariantId === productVariantId ? { ...l, quantity } : l)));
  }

  function removeLine(productVariantId: string) {
    setCart((prev) => prev.filter((l) => l.productVariantId !== productVariantId));
  }

  function checkout() {
    if (cart.length === 0) return;
    if (tenderedTooLow) {
      setError("Amount tendered must be at least the total.");
      return;
    }
    setError(null);
    setCompletedSale(null);

    const customerName = customers.find((c) => c.id === customerId)?.label ?? null;
    const soldItems: ReceiptPrintItem[] = cart.map((l) => ({
      name: l.name,
      sku: l.sku,
      quantity: l.quantity,
      unitPrice: l.unitPrice * (1 - l.discountPercent / 100),
      lineTotal: l.quantity * l.unitPrice * (1 - l.discountPercent / 100),
    }));

    const formData = new FormData();
    formData.set("branchId", branchId);
    formData.set("warehouseId", warehouseId);
    if (customerId) formData.set("customerId", customerId);
    formData.set("method", method);
    if (overallDiscountPercent > 0) formData.set("discountPercent", String(overallDiscountPercent));
    formData.set(
      "lines",
      JSON.stringify(
        cart.map((l) => ({
          productVariantId: l.productVariantId,
          quantity: l.quantity,
          unitPrice: l.unitPrice * (1 - l.discountPercent / 100),
        })),
      ),
    );

    startTransition(async () => {
      const result = await checkoutPosSaleAction(undefined, formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      setCompletedSale({
        docNumber: result.docNumber ?? "",
        total: Number(result.total ?? 0),
        method,
        amountTendered: method === "cash" ? (tenderedAmount ?? Number(result.total ?? 0)) : null,
        customerName,
        items: soldItems,
        completedAt: new Date().toISOString(),
      });
      setCart([]);
      setTendered("");
      setOverallDiscountPercent(0);
    });
  }

  function printReceipt() {
    if (!completedSale) return;
    const html = buildReceiptHtml({
      shopName,
      shopAddress,
      shopPhone,
      customerName: completedSale.customerName,
      paymentMethod: completedSale.method,
      total: completedSale.total,
      amountTendered: completedSale.amountTendered,
      createdAt: completedSale.completedAt,
      items: completedSale.items,
      refCode: completedSale.docNumber,
    });
    if (!printReceiptHtml(html)) {
      setError("Allow pop-ups to print the receipt.");
    }
  }

  const varianceBanner = closeSummary && (
    <div
      className={`mb-4 rounded-xl border p-3 text-sm ${
        Number(closeSummary.variance) === 0
          ? "border-accent-200 bg-accent-50 text-accent-800"
          : Number(closeSummary.variance) > 0
            ? "border-sky-200 bg-sky-50 text-sky-800"
            : "border-rose-200 bg-rose-50 text-rose-800"
      }`}
    >
      <p className="font-medium">Register closed.</p>
      <p className="mt-0.5">
        Expected {Number(closeSummary.expected).toLocaleString()} · Counted {Number(closeSummary.counted).toLocaleString()} ·{" "}
        {Number(closeSummary.variance) === 0
          ? "Exact match, no variance."
          : Number(closeSummary.variance) > 0
            ? `Over by ${Number(closeSummary.variance).toLocaleString()}.`
            : `Short by ${Math.abs(Number(closeSummary.variance)).toLocaleString()}.`}
      </p>
    </div>
  );

  if (!openSession) {
    return (
      <div>
        {varianceBanner}
        <OpenRegisterForm branchId={branchId} />
      </div>
    );
  }

  return (
    <div>
      {varianceBanner}
      <RegisterStatusBar
        branchId={branchId}
        openingBalance={openSession.openingBalance}
        openedAt={openSession.openedAt}
        openedByName={openSession.openedByName}
        pending={closePending}
        error={closeError}
        onClose={closeRegister}
      />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
      {/* Product grid */}
      <div className="lg:col-span-3">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="relative flex-1 min-w-[180px]">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400">
              <circle cx="9" cy="9" r="6" />
              <path d="m17 17-4-4" strokeLinecap="round" />
            </svg>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filteredVariants.length > 0) {
                  addToCart(filteredVariants[0]);
                  setSearch("");
                }
              }}
              placeholder="Search or scan barcode..."
              title="Barcode scanner ready — scan anywhere on this screen"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </div>
          <Select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="w-auto">
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
        </div>
        {scanError && <p className="mt-2 text-xs font-medium text-danger-600">{scanError}</p>}

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {filteredVariants.map((v) => {
            const qty = stockMap.get(v.id) ?? 0;
            const outOfStock = qty <= 0;
            return (
            <button
              key={v.id}
              type="button"
              disabled={outOfStock}
              onClick={() => addToCart(v)}
              className={`group flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-all ${
                outOfStock ? "cursor-not-allowed opacity-50" : "hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
              }`}
            >
              <div className="flex w-full items-start justify-between">
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg text-sm font-bold ${colorFor(v.id)}`}>
                  {v.name.charAt(0).toUpperCase()}
                </div>
                <Badge tone={qty > 0 ? "accent" : "slate"} className="px-2 py-0.5 text-[10px]">
                  {qty > 0 ? `Stock ${qty % 1 === 0 ? qty : qty.toFixed(1)}` : "Out of stock"}
                </Badge>
              </div>
              <p className="mt-2 line-clamp-2 text-sm font-medium text-slate-900">{v.name}</p>
              <p className="text-xs text-slate-400">{v.sku}</p>
              <p className="mt-1 text-sm font-semibold text-brand-700">{Number(v.sellingPrice).toLocaleString()}</p>
            </button>
            );
          })}
          {filteredVariants.length === 0 && (
            <p className="col-span-full py-12 text-center text-sm text-slate-400">No products match &quot;{search}&quot;.</p>
          )}
        </div>
      </div>

      {/* Cart */}
      <div className="lg:col-span-2">
        <div className="sticky top-20 rounded-xl border border-slate-200 bg-white shadow-sm">
          {heldError && (
            <p className="border-b border-slate-100 px-3 py-2 text-xs font-medium text-danger-600">{heldError}</p>
          )}
          {heldSales.length > 0 && (
            <div className="flex flex-wrap gap-2 border-b border-slate-100 p-3">
              {heldSales.map((h, i) => {
                const heldSubtotal = h.cart.reduce((sum, l) => sum + l.quantity * l.unitPrice * (1 - l.discountPercent / 100), 0);
                const heldTotal = heldSubtotal * (1 - h.overallDiscountPercent / 100);
                const heldItems = h.cart.reduce((sum, l) => sum + l.quantity, 0);
                return (
                  <div key={h.id} className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                    <button type="button" onClick={() => resumeSale(h.id)} className="font-medium hover:underline">
                      Hold {i + 1} · {heldItems} item{heldItems === 1 ? "" : "s"} · {heldTotal.toLocaleString()}
                    </button>
                    <button type="button" onClick={() => discardHeldSale(h.id)} className="text-amber-600 hover:text-amber-900" title="Discard held sale">
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          <div className="space-y-3 border-b border-slate-100 p-4">
            <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Walk-in customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="max-h-[360px] overflow-y-auto p-4">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-6 w-6">
                    <circle cx="9" cy="20" r="1.4" />
                    <circle cx="17" cy="20" r="1.4" />
                    <path d="M2.5 3h2l2.4 12.2a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.6L19.5 7h-15" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <p className="mt-3 text-sm font-medium text-slate-500">Cart is empty</p>
                <p className="text-xs text-slate-400">Click a product to add it</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {cart.map((l) => {
                  const lineTotal = l.quantity * l.unitPrice * (1 - l.discountPercent / 100);
                  return (
                  <li key={l.productVariantId} className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{l.name}</p>
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs text-slate-400">{l.unitPrice.toLocaleString()} each</p>
                        <span className="text-xs text-slate-300">·</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="1"
                          value={l.discountPercent || ""}
                          onChange={(e) => setLineDiscount(l.productVariantId, e.target.value === "" ? 0 : Number(e.target.value))}
                          placeholder="0"
                          title="Line discount %"
                          className="w-10 rounded border border-slate-200 px-1 py-0.5 text-[11px] font-mono focus:border-brand-500 focus:outline-none"
                        />
                        <span className="text-[11px] text-slate-400">% off</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setQuantity(l.productVariantId, l.quantity - 1)}
                        className="flex h-7 w-7 items-center justify-center text-slate-500 hover:text-slate-900"
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-sm font-medium">{l.quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity(l.productVariantId, l.quantity + 1)}
                        className="flex h-7 w-7 items-center justify-center text-slate-500 hover:text-slate-900"
                      >
                        +
                      </button>
                    </div>
                    <p className="w-20 shrink-0 text-right text-sm font-semibold text-slate-900">
                      {lineTotal.toLocaleString()}
                    </p>
                  </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-100 p-4">
            {cart.length > 0 && (
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={holdSale} disabled={heldPending} className="flex-1">
                  Hold sale
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={clearCart} className="flex-1">
                  Clear cart
                </Button>
              </div>
            )}
            {cart.length > 0 && (
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pos-overall-discount" className="text-sm text-slate-500">
                  Overall discount
                </label>
                <div className="flex items-center gap-1">
                  <input
                    id="pos-overall-discount"
                    type="number"
                    min={0}
                    max={100}
                    step="1"
                    value={overallDiscountPercent || ""}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setOverallDiscountPercent(Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0);
                    }}
                    placeholder="0"
                    className="w-14 rounded-lg border border-slate-300 px-2 py-1 text-right text-sm font-mono focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                  <span className="text-sm text-slate-500">%</span>
                </div>
              </div>
            )}
            {overallDiscountPercent > 0 && (
              <div className="flex items-baseline justify-between text-sm text-slate-400">
                <span>Subtotal</span>
                <span>{subtotalAfterLineDiscounts.toLocaleString()}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-slate-500">{itemCount} item{itemCount === 1 ? "" : "s"}</span>
              <span className="text-2xl font-semibold text-slate-900">{total.toLocaleString()}</span>
            </div>
            <Select value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="cheque">Cheque</option>
            </Select>
            {method === "cash" && (
              <div className="space-y-2">
                <input
                  type="number"
                  step="0.01"
                  min={total}
                  value={tendered}
                  onChange={(e) => setTendered(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !tenderedTooLow) checkout();
                  }}
                  placeholder={`Amount tendered (${total.toLocaleString()})`}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base font-mono shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                />
                {change !== null && !tenderedTooLow && (
                  <div className="flex items-center justify-between rounded-lg border border-accent-200 bg-accent-50 px-3.5 py-2">
                    <span className="text-sm font-medium text-accent-700">Change</span>
                    <span className="font-mono text-lg font-bold text-accent-700">{change.toLocaleString()}</span>
                  </div>
                )}
              </div>
            )}
            <Button type="button" onClick={checkout} disabled={pending || cart.length === 0 || tenderedTooLow} size="lg" className="w-full">
              {pending ? "Processing..." : "Complete sale"}
            </Button>
            {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            {completedSale && (
              <div className="space-y-2 rounded-lg border border-accent-200 bg-accent-50 px-3 py-2.5 text-sm text-accent-700">
                <p>
                  Sale {completedSale.docNumber} completed — {completedSale.total.toLocaleString()}
                </p>
                {completedSale.method === "cash" && completedSale.amountTendered !== null && completedSale.amountTendered > completedSale.total && (
                  <p>
                    Tendered {completedSale.amountTendered.toLocaleString()} · Change{" "}
                    {(completedSale.amountTendered - completedSale.total).toLocaleString()}
                  </p>
                )}
                <Button type="button" variant="outline" size="sm" onClick={printReceipt} className="w-full">
                  Print receipt
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
