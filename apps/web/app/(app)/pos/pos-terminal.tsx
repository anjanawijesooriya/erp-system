"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Label, Select } from "@erp/ui/input";
import { Badge } from "@erp/ui/badge";
import {
  breakPackageAction,
  checkoutPosSaleAction,
  closeRegisterAction,
  discardHeldSaleAction,
  holdSaleAction,
  lookupInvoiceForReturnAction,
  posCustomerReturnAction,
  processTradeInAction,
  quickAddCustomerAction,
  resumeHeldSaleAction,
} from "./actions";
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

type PaymentMethod = "cash" | "bank" | "cheque" | "card" | "online" | "koko" | "mintpay" | "payzy" | "amex" | "cod" | "gift_voucher";

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  bank: "Bank",
  online: "Online",
  cheque: "Cheque",
  koko: "Koko",
  mintpay: "Mintpay",
  payzy: "Payzy",
  amex: "Amex",
  cod: "Cash on delivery",
  gift_voucher: "Gift voucher",
};

/** BNPL/wallet providers — only usable against a named, registered customer, same as the real-world checkout these mirror. */
const REGISTERED_CUSTOMER_ONLY_METHODS: PaymentMethod[] = ["koko", "mintpay", "payzy", "amex"];

interface PaymentLine {
  method: PaymentMethod;
  amount: string;
  voucherCode?: string;
}

interface HeldSale {
  id: string;
  cart: CartLine[];
  customerId: string;
  method: PaymentMethod;
  tendered: string;
  overallDiscountPercent: number;
  createdAt: string;
}

const MAX_HELD_SALES = 5;
const CASH_DENOMINATIONS = [1, 2, 5, 10, 20, 50, 100, 500, 1000, 5000];

interface CompletedSale {
  docNumber: string;
  total: number;
  method: PaymentMethod;
  paymentsSummary: { method: PaymentMethod; amount: number }[];
  amountTendered: number | null;
  customerName: string | null;
  items: ReceiptPrintItem[];
  completedAt: string;
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  extraCharge: number;
  tradeInCredit: number;
}

export function PosTerminal({
  branches,
  warehouses,
  customers,
  variants,
  stock,
  shopName,
  shopLogo,
  shopAddress,
  shopPhone,
  openSession,
  initialHeldSales,
  categories,
  enabledCourierProviders,
  dhlConfigured,
}: {
  branches: { id: string; name: string }[];
  warehouses: { id: string; name: string }[];
  customers: { id: string; label: string; defaultDiscountPercent?: number }[];
  variants: PosVariantOption[];
  stock: StockRow[];
  shopName: string;
  shopLogo?: string | null;
  shopAddress?: string | null;
  shopPhone?: string | null;
  openSession: { id: string; openingBalance: string; openedAt: string; openedByName: string } | null;
  initialHeldSales: HeldSale[];
  categories: { id: string; name: string }[];
  enabledCourierProviders: { value: string; label: string }[];
  dhlConfigured: boolean;
}) {
  const [branchId] = useState(branches[0]?.id ?? "");
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [customerId, setCustomerId] = useState("");
  const [categoryId, setCategoryId] = useState<string | "all">("all");
  const [viewMode, setViewMode] = useState<"tile" | "list">("tile");
  const [customerList, setCustomerList] = useState(customers);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddName, setQuickAddName] = useState("");
  const [quickAddPhone, setQuickAddPhone] = useState("");
  const [quickAddError, setQuickAddError] = useState<string | null>(null);
  const [quickAddPending, startQuickAddTransition] = useTransition();

  function submitQuickAddCustomer() {
    const name = quickAddName.trim();
    if (!name) {
      setQuickAddError("Name is required.");
      return;
    }
    const formData = new FormData();
    formData.set("name", name);
    formData.set("phone", quickAddPhone.trim());
    startQuickAddTransition(async () => {
      const result = await quickAddCustomerAction(undefined, formData);
      if (result.error) {
        setQuickAddError(result.error);
        return;
      }
      setCustomerList((prev) => [...prev, { id: result.id!, label: result.label! }]);
      setCustomerId(result.id!);
      setQuickAddOpen(false);
      setQuickAddName("");
      setQuickAddPhone("");
      setQuickAddError(null);
    });
  }

  const [returnOpen, setReturnOpen] = useState(false);
  const [returnDocNumber, setReturnDocNumber] = useState("");
  const [returnLookupError, setReturnLookupError] = useState<string | null>(null);
  const [returnLookupPending, startReturnLookupTransition] = useTransition();
  const [returnInvoice, setReturnInvoice] = useState<Awaited<ReturnType<typeof lookupInvoiceForReturnAction>> | null>(null);
  const [returnQuantities, setReturnQuantities] = useState<Record<string, string>>({});
  const [returnSubmitPending, startReturnSubmitTransition] = useTransition();
  const [returnSubmitError, setReturnSubmitError] = useState<string | null>(null);
  const [returnDone, setReturnDone] = useState<string | null>(null);

  function openReturnModal() {
    setReturnOpen(true);
    setReturnDocNumber("");
    setReturnLookupError(null);
    setReturnInvoice(null);
    setReturnQuantities({});
    setReturnSubmitError(null);
    setReturnDone(null);
  }

  function lookupReturnInvoice() {
    if (!returnDocNumber.trim()) return;
    setReturnLookupError(null);
    startReturnLookupTransition(async () => {
      const result = await lookupInvoiceForReturnAction(returnDocNumber.trim());
      if ("error" in result) {
        setReturnLookupError(result.error);
        setReturnInvoice(null);
        return;
      }
      setReturnInvoice(result);
      setReturnQuantities(Object.fromEntries(result.lines.map((l) => [l.productVariantId, ""])));
    });
  }

  function submitReturn() {
    if (!returnInvoice || "error" in returnInvoice) return;
    const lines = returnInvoice.lines
      .map((l) => ({
        productVariantId: l.productVariantId,
        quantity: Math.min(Number(returnQuantities[l.productVariantId] || 0), l.quantity),
        unitPrice: l.unitPrice,
      }))
      .filter((l) => l.quantity > 0);
    if (lines.length === 0) {
      setReturnSubmitError("Enter a quantity to return for at least one item.");
      return;
    }
    const formData = new FormData();
    formData.set("branchId", branchId);
    formData.set("warehouseId", warehouseId);
    formData.set("customerId", returnInvoice.customerId);
    formData.set("invoiceId", returnInvoice.invoiceId);
    formData.set("lines", JSON.stringify(lines));
    setReturnSubmitError(null);
    startReturnSubmitTransition(async () => {
      const result = await posCustomerReturnAction(undefined, formData);
      if (result.error) {
        setReturnSubmitError(result.error);
        return;
      }
      setReturnDone(result.docNumber ?? null);
      setReturnInvoice(null);
      setReturnQuantities({});
    });
  }

  const [tradeInOpen, setTradeInOpen] = useState(false);
  const [tradeInVariantId, setTradeInVariantId] = useState("");
  const [tradeInQuantity, setTradeInQuantity] = useState("1");
  const [tradeInValue, setTradeInValue] = useState("");
  const [tradeInCondition, setTradeInCondition] = useState<"A" | "B" | "C" | "D" | "scrap">("A");
  const [tradeInSerial, setTradeInSerial] = useState("");
  const [tradeInIdNumber, setTradeInIdNumber] = useState("");
  const [tradeInError, setTradeInError] = useState<string | null>(null);
  const [tradeInPending, startTradeInTransition] = useTransition();
  const [tradeInDone, setTradeInDone] = useState(false);

  function openTradeInModal() {
    setTradeInOpen(true);
    setTradeInVariantId("");
    setTradeInQuantity("1");
    setTradeInValue("");
    setTradeInCondition("A");
    setTradeInSerial("");
    setTradeInIdNumber("");
    setTradeInError(null);
    setTradeInDone(false);
  }

  function submitTradeIn() {
    if (!tradeInVariantId) {
      setTradeInError("Choose the item being traded in.");
      return;
    }
    const formData = new FormData();
    formData.set("warehouseId", warehouseId);
    formData.set("productVariantId", tradeInVariantId);
    formData.set("quantity", tradeInQuantity);
    formData.set("tradeInValue", tradeInValue || "0");
    formData.set("condition", tradeInCondition);
    formData.set("serialOrImei", tradeInSerial);
    formData.set("idNumber", tradeInIdNumber);
    setTradeInError(null);
    startTradeInTransition(async () => {
      const result = await processTradeInAction(undefined, formData);
      if (result.error) {
        setTradeInError(result.error);
        return;
      }
      setTradeInCredit((prev) => prev + (result.creditValue ?? 0));
      if (result.adjustmentId) setTradeInAdjustmentIds((prev) => [...prev, result.adjustmentId!]);
      setTradeInDone(true);
    });
  }

  const [breakPackageOpen, setBreakPackageOpen] = useState(false);
  const [breakPackageVariantId, setBreakPackageVariantId] = useState("");
  const [breakLooseVariantId, setBreakLooseVariantId] = useState("");
  const [breakPackageQuantity, setBreakPackageQuantity] = useState("1");
  const [breakUnitsPerPackage, setBreakUnitsPerPackage] = useState("");
  const [breakPackageCost, setBreakPackageCost] = useState("");
  const [breakPackageError, setBreakPackageError] = useState<string | null>(null);
  const [breakPackagePending, startBreakPackageTransition] = useTransition();
  const [breakPackageResult, setBreakPackageResult] = useState<number | null>(null);

  function openBreakPackageModal() {
    setBreakPackageOpen(true);
    setBreakPackageVariantId("");
    setBreakLooseVariantId("");
    setBreakPackageQuantity("1");
    setBreakUnitsPerPackage("");
    setBreakPackageCost("");
    setBreakPackageError(null);
    setBreakPackageResult(null);
  }

  function submitBreakPackage() {
    if (!breakPackageVariantId || !breakLooseVariantId) {
      setBreakPackageError("Choose both the packaged item and the loose item.");
      return;
    }
    const formData = new FormData();
    formData.set("warehouseId", warehouseId);
    formData.set("packageVariantId", breakPackageVariantId);
    formData.set("looseVariantId", breakLooseVariantId);
    formData.set("packageQuantity", breakPackageQuantity);
    formData.set("unitsPerPackage", breakUnitsPerPackage);
    formData.set("packageCost", breakPackageCost || "0");
    setBreakPackageError(null);
    startBreakPackageTransition(async () => {
      const result = await breakPackageAction(undefined, formData);
      if (result.error) {
        setBreakPackageError(result.error);
        return;
      }
      setBreakPackageResult(result.looseQuantity ?? null);
    });
  }

  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [tendered, setTendered] = useState("");
  const [voucherCode, setVoucherCode] = useState("");
  const [splitMode, setSplitMode] = useState(false);
  const [payments, setPayments] = useState<PaymentLine[]>([
    { method: "cash", amount: "" },
    { method: "card", amount: "" },
  ]);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryMobile, setDeliveryMobile] = useState("");
  const [courierProvider, setCourierProvider] = useState("manual");
  const [receiverName, setReceiverName] = useState("");
  const [receiverCity, setReceiverCity] = useState("");
  const [receiverPostalCode, setReceiverPostalCode] = useState("");
  const [receiverCountryCode, setReceiverCountryCode] = useState("LK");
  const [overallDiscountPercent, setOverallDiscountPercent] = useState(0);
  const [extraChargeEnabled, setExtraChargeEnabled] = useState(false);
  const [extraChargeAmount, setExtraChargeAmount] = useState("");

  useEffect(() => {
    if (customerId) return;
    if (REGISTERED_CUSTOMER_ONLY_METHODS.includes(method)) setMethod("cash");
    setPayments((prev) => prev.map((p) => (REGISTERED_CUSTOMER_ONLY_METHODS.includes(p.method) ? { ...p, method: "cash" } : p)));
  }, [customerId, method]);
  const [tradeInCredit, setTradeInCredit] = useState(0);
  const [tradeInAdjustmentIds, setTradeInAdjustmentIds] = useState<string[]>([]);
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
    return variants.filter((v) => {
      if (categoryId !== "all" && v.categoryId !== categoryId) return false;
      if (!q) return true;
      return v.name.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q);
    });
  }, [search, variants, categoryId]);

  const stockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of stock) {
      if (row.warehouseId === warehouseId) map.set(row.productVariantId, Number(row.quantity));
    }
    return map;
  }, [stock, warehouseId]);

  // One tile per product on the grid (like AsipBook), not one per variant —
  // a product with several variants shows its cheapest/default-first
  // variant and opens a picker on click instead of listing every SKU.
  const productTiles = useMemo(() => {
    const byProduct = new Map<string, PosVariantOption[]>();
    for (const v of filteredVariants) {
      const list = byProduct.get(v.productId);
      if (list) list.push(v);
      else byProduct.set(v.productId, [v]);
    }
    return Array.from(byProduct.values()).map((group) => {
      const sellable = group.length > 1 ? group.filter((v) => v.variantName !== "Default") : group;
      const sorted = [...sellable].sort((a, b) => {
        if (a.variantName === "Default") return -1;
        if (b.variantName === "Default") return 1;
        return (stockMap.get(b.id) ?? 0) - (stockMap.get(a.id) ?? 0);
      });
      const primary = sorted[0]!;
      return { productId: primary.productId, productName: primary.productName, primary, variants: sorted };
    });
  }, [filteredVariants, stockMap]);

  const [variantPicker, setVariantPicker] = useState<{ productName: string; variants: PosVariantOption[] } | null>(null);

  function handleTileClick(tile: (typeof productTiles)[number]) {
    if (tile.variants.length > 1) {
      setVariantPicker({ productName: tile.productName, variants: tile.variants });
    } else {
      addToCart(tile.primary);
    }
  }

  const subtotalAfterLineDiscounts = useMemo(
    () => cart.reduce((sum, l) => sum + l.quantity * l.unitPrice * (1 - l.discountPercent / 100), 0),
    [cart],
  );
  const extraCharge = extraChargeEnabled ? Number(extraChargeAmount) || 0 : 0;
  const total = useMemo(
    () => Math.max(0, subtotalAfterLineDiscounts * (1 - overallDiscountPercent / 100) + extraCharge - tradeInCredit),
    [subtotalAfterLineDiscounts, overallDiscountPercent, extraCharge, tradeInCredit],
  );
  const itemCount = useMemo(() => cart.reduce((sum, l) => sum + l.quantity, 0), [cart]);
  const tenderedAmount = tendered.trim() === "" ? null : Number(tendered);
  const change = tenderedAmount !== null ? tenderedAmount - total : null;
  const tenderedTooLow = method === "cash" && tenderedAmount !== null && tenderedAmount < total;

  const splitTotal = useMemo(() => payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0), [payments]);
  const splitRemaining = total - splitTotal;
  const splitMismatch = splitMode && Math.abs(splitRemaining) > 0.01;

  useEffect(() => {
    if (courierProvider === "dhl" && dhlConfigured && !receiverName) {
      setReceiverName(customers.find((c) => c.id === customerId)?.label ?? "Walk-in Customer");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courierProvider, customerId]);

  const hasCodPayment = splitMode ? payments.some((p) => p.method === "cod") : method === "cod";
  const codMissingAddress = hasCodPayment && deliveryAddress.trim() === "";
  const isLiveDhl = hasCodPayment && courierProvider === "dhl" && dhlConfigured;
  const codMissingDhlFields =
    isLiveDhl && (!receiverName.trim() || !deliveryMobile.trim() || !receiverCity.trim() || !receiverPostalCode.trim() || !receiverCountryCode.trim());

  function setPaymentLineMethod(index: number, m: PaymentMethod) {
    setPayments((prev) => prev.map((p, i) => (i === index ? { ...p, method: m } : p)));
  }
  function setPaymentLineAmount(index: number, amount: string) {
    setPayments((prev) => prev.map((p, i) => (i === index ? { ...p, amount } : p)));
  }
  function setPaymentLineVoucherCode(index: number, voucherCode: string) {
    setPayments((prev) => prev.map((p, i) => (i === index ? { ...p, voucherCode } : p)));
  }
  function addPaymentLine() {
    const unused = (Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).find((m) => !payments.some((p) => p.method === m));
    setPayments((prev) => [...prev, { method: unused ?? "cash", amount: "" }]);
  }
  function removePaymentLine(index: number) {
    setPayments((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }
  function addCashDenomination(value: number) {
    const current = tenderedAmount ?? 0;
    setTendered((current + value).toString());
  }
  function appendKeypadDigit(digit: string) {
    setTendered((prev) => {
      if (digit === "." && prev.includes(".")) return prev;
      return prev + digit;
    });
  }
  function keypadBackspace() {
    setTendered((prev) => prev.slice(0, -1));
  }

  function fillRemainingOn(index: number) {
    setPayments((prev) =>
      prev.map((p, i) => {
        if (i !== index) return p;
        const others = prev.reduce((sum, p2, j) => sum + (j === index ? 0 : Number(p2.amount) || 0), 0);
        return { ...p, amount: Math.max(0, total - others).toFixed(2) };
      }),
    );
  }

  function addToCart(variant: PosVariantOption) {
    const available = stockMap.get(variant.id) ?? 0;
    if (variant.itemType !== "service" && available <= 0) {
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
    if (!splitMode && tenderedTooLow) {
      setError("Amount tendered must be at least the total.");
      return;
    }
    if (codMissingAddress) {
      setError("Enter a delivery address for the cash-on-delivery portion.");
      return;
    }
    if (codMissingDhlFields) {
      setError("Receiver name, mobile, city, postal code and country code are required to book with DHL.");
      return;
    }
    if (splitMismatch) {
      setError(
        splitRemaining > 0
          ? `Still ${splitRemaining.toLocaleString()} left to assign across payment methods.`
          : `Payments exceed the total by ${Math.abs(splitRemaining).toLocaleString()}.`,
      );
      return;
    }
    if (splitMode ? payments.some((p) => p.method === "gift_voucher" && !p.voucherCode?.trim()) : method === "gift_voucher" && !voucherCode.trim()) {
      setError("Enter the gift voucher code being redeemed.");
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

    const paymentsPayload = splitMode
      ? payments.filter((p) => Number(p.amount) > 0).map((p) => ({ method: p.method, amount: Number(p.amount), voucherCode: p.voucherCode }))
      : [{ method, amount: total, voucherCode: method === "gift_voucher" ? voucherCode : undefined }];

    const formData = new FormData();
    formData.set("branchId", branchId);
    formData.set("warehouseId", warehouseId);
    if (customerId) formData.set("customerId", customerId);
    if (overallDiscountPercent > 0) formData.set("discountPercent", String(overallDiscountPercent));
    if (extraCharge > 0) formData.set("extraChargeAmount", String(extraCharge));
    if (tradeInAdjustmentIds.length > 0) formData.set("tradeInAdjustmentIds", JSON.stringify(tradeInAdjustmentIds));
    formData.set("payments", JSON.stringify(paymentsPayload));
    if (hasCodPayment) {
      formData.set("deliveryAddress", deliveryAddress);
      if (deliveryMobile) formData.set("deliveryMobile", deliveryMobile);
      formData.set("courierProvider", courierProvider);
      if (isLiveDhl) {
        formData.set("receiverName", receiverName || customerName || "");
        formData.set("receiverCity", receiverCity);
        formData.set("receiverPostalCode", receiverPostalCode);
        formData.set("receiverCountryCode", receiverCountryCode);
      }
    }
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
        method: splitMode ? "cash" : method,
        paymentsSummary: paymentsPayload,
        amountTendered: !splitMode && method === "cash" ? (tenderedAmount ?? Number(result.total ?? 0)) : null,
        customerName,
        items: soldItems,
        completedAt: new Date().toISOString(),
        subtotal: subtotalAfterLineDiscounts,
        discountPercent: overallDiscountPercent,
        discountAmount: subtotalAfterLineDiscounts * (overallDiscountPercent / 100),
        extraCharge,
        tradeInCredit,
      });
      setCart([]);
      setTendered("");
      setVoucherCode("");
      setOverallDiscountPercent(0);
      setExtraChargeEnabled(false);
      setExtraChargeAmount("");
      setTradeInCredit(0);
      setTradeInAdjustmentIds([]);
      setPayments([
        { method: "cash", amount: "" },
        { method: "card", amount: "" },
      ]);
      setDeliveryAddress("");
      setDeliveryMobile("");
      setCourierProvider("manual");
    });
  }

  const checkoutRef = useCallback(() => checkout(), [checkout]);
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "F10") {
        e.preventDefault();
        checkoutRef();
      } else if (e.key === "F7") {
        e.preventDefault();
        document.getElementById("pos-overall-discount")?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [checkoutRef]);

  function printReceipt() {
    if (!completedSale) return;
    const html = buildReceiptHtml({
      shopName,
      shopLogo,
      shopAddress,
      shopPhone,
      customerName: completedSale.customerName,
      paymentMethod: completedSale.method,
      total: completedSale.total,
      amountTendered: completedSale.amountTendered,
      createdAt: completedSale.completedAt,
      items: completedSale.items,
      refCode: completedSale.docNumber,
      subtotal: completedSale.subtotal,
      discountPercent: completedSale.discountPercent,
      discountAmount: completedSale.discountAmount,
      extraCharge: completedSale.extraCharge,
      tradeInCredit: completedSale.tradeInCredit,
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
      <div className="flex items-center justify-between gap-3">
        <RegisterStatusBar
          branchId={branchId}
          openingBalance={openSession.openingBalance}
          openedAt={openSession.openedAt}
          openedByName={openSession.openedByName}
          pending={closePending}
          error={closeError}
          onClose={closeRegister}
        />
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={openReturnModal}>
            Customer Return
          </Button>
          <Button type="button" variant="outline" onClick={openTradeInModal}>
            Trade-In
          </Button>
          <Button type="button" variant="outline" onClick={openBreakPackageModal}>
            Break Package
          </Button>
        </div>
      </div>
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
          <div className="flex overflow-hidden rounded-lg border border-slate-300">
            <button
              type="button"
              title="Tile view"
              onClick={() => setViewMode("tile")}
              className={`px-2.5 py-2 text-xs font-semibold ${viewMode === "tile" ? "bg-brand-700 text-white" : "text-slate-500 hover:bg-slate-50"}`}
            >
              ▦
            </button>
            <button
              type="button"
              title="List view"
              onClick={() => setViewMode("list")}
              className={`px-2.5 py-2 text-xs font-semibold ${viewMode === "list" ? "bg-brand-700 text-white" : "text-slate-500 hover:bg-slate-50"}`}
            >
              ☰
            </button>
          </div>
        </div>
        {scanError && <p className="mt-2 text-xs font-medium text-danger-600">{scanError}</p>}
        <p className="mt-1 text-[11px] text-slate-400">Shortcuts: F7 bill discount · F10 complete sale</p>

        {categories.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryId("all")}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                categoryId === "all" ? "bg-brand-700 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  categoryId === c.id ? "bg-brand-700 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {viewMode === "tile" ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {productTiles.map((tile) => {
              const v = tile.primary;
              const isService = v.itemType === "service";
              const anyInStock = isService || tile.variants.some((variant) => (stockMap.get(variant.id) ?? 0) > 0);
              const outOfStock = !anyInStock;
              const qty = stockMap.get(v.id) ?? 0;
              const hasVariants = tile.variants.length > 1;
              return (
              <button
                key={tile.productId}
                type="button"
                disabled={outOfStock}
                onClick={() => handleTileClick(tile)}
                className={`group flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-all ${
                  outOfStock ? "cursor-not-allowed opacity-50" : "hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
                }`}
              >
                <div className="flex w-full items-start justify-between">
                  {v.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- data URI, not a static/remote asset Next's image optimizer can handle
                    <img src={v.image} alt="" className="h-10 w-10 rounded-lg object-cover" />
                  ) : (
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg text-sm font-bold ${colorFor(tile.productId)}`}>
                      {tile.productName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <Badge tone={isService ? "accent" : anyInStock ? "accent" : "slate"} className="px-2 py-0.5 text-[10px]">
                    {isService ? "Service" : hasVariants ? `${tile.variants.length} variants` : anyInStock ? `Stock ${qty % 1 === 0 ? qty : qty.toFixed(1)}` : "Out of stock"}
                  </Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm font-medium text-slate-900">{tile.productName}</p>
                <p className="text-xs text-slate-400">{hasVariants ? `${v.sku} + ${tile.variants.length - 1} more` : v.sku}</p>
                <p className="mt-1 text-sm font-semibold text-brand-700">{Number(v.sellingPrice).toLocaleString()}</p>
              </button>
              );
            })}
            {productTiles.length === 0 && (
              <p className="col-span-full py-12 text-center text-sm text-slate-400">No products match &quot;{search}&quot;.</p>
            )}
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {productTiles.map((tile) => {
              const v = tile.primary;
              const isService = v.itemType === "service";
              const anyInStock = isService || tile.variants.some((variant) => (stockMap.get(variant.id) ?? 0) > 0);
              const outOfStock = !anyInStock;
              const qty = stockMap.get(v.id) ?? 0;
              const hasVariants = tile.variants.length > 1;
              return (
                <button
                  key={tile.productId}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => handleTileClick(tile)}
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                    outOfStock ? "cursor-not-allowed opacity-50" : "hover:bg-slate-50"
                  }`}
                >
                  {v.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- data URI, not a static/remote asset Next's image optimizer can handle
                    <img src={v.image} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${colorFor(tile.productId)}`}>
                      {tile.productName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{tile.productName}</p>
                    <p className="text-xs text-slate-400">{hasVariants ? `${tile.variants.length} variants` : v.sku}</p>
                  </div>
                  <Badge tone={isService ? "accent" : anyInStock ? "accent" : "slate"} className="shrink-0 px-2 py-0.5 text-[10px]">
                    {isService ? "Service" : hasVariants ? `${tile.variants.length} variants` : anyInStock ? `Stock ${qty % 1 === 0 ? qty : qty.toFixed(1)}` : "Out of stock"}
                  </Badge>
                  <p className="w-20 shrink-0 text-right text-sm font-semibold text-brand-700">{Number(v.sellingPrice).toLocaleString()}</p>
                </button>
              );
            })}
            {productTiles.length === 0 && (
              <p className="py-12 text-center text-sm text-slate-400">No products match &quot;{search}&quot;.</p>
            )}
          </div>
        )}
      </div>

      {variantPicker && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40 p-4" onClick={() => setVariantPicker(null)}>
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">{variantPicker.productName} — choose a variant</h3>
              <button type="button" onClick={() => setVariantPicker(null)} className="text-slate-400 hover:text-slate-600">
                ×
              </button>
            </div>
            <div className="max-h-80 space-y-1.5 overflow-y-auto">
              {variantPicker.variants.map((v) => {
                const qty = stockMap.get(v.id) ?? 0;
                const isService = v.itemType === "service";
                const outOfStock = !isService && qty <= 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => {
                      addToCart(v);
                      setVariantPicker(null);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-left transition-colors ${
                      outOfStock ? "cursor-not-allowed opacity-50" : "hover:border-brand-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{v.variantName === "Default" ? "Default" : v.variantName}</p>
                      <p className="text-xs text-slate-400">{v.sku}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge tone={isService ? "accent" : qty > 0 ? "accent" : "slate"} className="px-2 py-0.5 text-[10px]">
                        {isService ? "Service" : qty > 0 ? `Stock ${qty % 1 === 0 ? qty : qty.toFixed(1)}` : "Out of stock"}
                      </Badge>
                      <span className="text-sm font-semibold text-brand-700">{Number(v.sellingPrice).toLocaleString()}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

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
          <div className="space-y-2 border-b border-slate-100 p-4">
            <div className="flex gap-2">
              <Select
                value={customerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setCustomerId(id);
                  const picked = customerList.find((c) => c.id === id);
                  if (picked?.defaultDiscountPercent) setOverallDiscountPercent(picked.defaultDiscountPercent);
                }}
                className="flex-1"
              >
                <option value="">Walk-in customer</option>
                {customerList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
              <Button type="button" variant="outline" onClick={() => setQuickAddOpen((v) => !v)}>
                + New
              </Button>
            </div>
            {quickAddOpen && (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <input
                  autoFocus
                  placeholder="Customer name"
                  value={quickAddName}
                  onChange={(e) => setQuickAddName(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                />
                <input
                  placeholder="Phone (optional)"
                  value={quickAddPhone}
                  onChange={(e) => setQuickAddPhone(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                />
                {quickAddError && <p className="text-xs font-medium text-danger-600">{quickAddError}</p>}
                <div className="flex gap-2">
                  <Button type="button" size="sm" disabled={quickAddPending} onClick={submitQuickAddCustomer}>
                    {quickAddPending ? "Adding..." : "Add customer"}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setQuickAddOpen(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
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
            {cart.length > 0 && (
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm text-slate-500">
                  <input
                    type="checkbox"
                    checked={extraChargeEnabled}
                    onChange={(e) => {
                      setExtraChargeEnabled(e.target.checked);
                      if (!e.target.checked) setExtraChargeAmount("");
                    }}
                  />
                  Extra charge
                </label>
                {extraChargeEnabled && (
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={extraChargeAmount}
                    onChange={(e) => setExtraChargeAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-right text-sm font-mono focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                )}
              </div>
            )}
            {tradeInCredit > 0 && (
              <div className="flex items-center justify-between gap-2 text-sm text-accent-700">
                <span>Trade-in credit</span>
                <div className="flex items-center gap-2">
                  <span>− {tradeInCredit.toLocaleString()}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setTradeInCredit(0);
                      setTradeInAdjustmentIds([]);
                    }}
                    className="text-xs text-slate-400 hover:text-slate-600"
                    title="Remove trade-in credit"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-slate-500">{itemCount} item{itemCount === 1 ? "" : "s"}</span>
              <span className="text-2xl font-semibold text-slate-900">{total.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-400">Payment</span>
              <button
                type="button"
                onClick={() => setSplitMode((v) => !v)}
                className="text-xs font-semibold text-brand-700 hover:text-brand-800"
              >
                {splitMode ? "Use single method" : "Split payment"}
              </button>
            </div>
            {!splitMode && (
              <>
                <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                  {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[])
                    .filter((m) => customerId || !REGISTERED_CUSTOMER_ONLY_METHODS.includes(m))
                    .map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_METHOD_LABELS[m]}
                        {REGISTERED_CUSTOMER_ONLY_METHODS.includes(m) ? " (registered customers)" : ""}
                      </option>
                    ))}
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
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Quick cash</p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setTendered(total.toString())}
                          className="rounded-md border border-brand-200 bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                        >
                          Exact · {total.toLocaleString()}
                        </button>
                        {CASH_DENOMINATIONS.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => addCashDenomination(d)}
                            className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                          >
                            +{d.toLocaleString()}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {["7", "8", "9", "4", "5", "6", "1", "2", "3", ".", "0", "⌫"].map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => (key === "⌫" ? keypadBackspace() : appendKeypadDigit(key))}
                            className="rounded-md border border-slate-200 py-1.5 text-sm font-mono font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {key}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setTendered("")}
                        className="w-full rounded-md border border-slate-200 py-1 text-xs font-medium text-slate-500 hover:bg-slate-50"
                      >
                        Clear amount
                      </button>
                    </div>
                  </div>
                )}
                {method === "gift_voucher" && (
                  <input
                    type="text"
                    value={voucherCode}
                    onChange={(e) => setVoucherCode(e.target.value)}
                    placeholder="Voucher code"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                )}
              </>
            )}
            {splitMode && (
              <div className="space-y-2">
                {payments.map((p, i) => (
                  <div key={i}>
                  <div className="flex items-center gap-1.5">
                    <Select value={p.method} onChange={(e) => setPaymentLineMethod(i, e.target.value as PaymentMethod)} className="flex-1">
                      {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[])
                        .filter((m) => customerId || !REGISTERED_CUSTOMER_ONLY_METHODS.includes(m))
                        .map((m) => (
                          <option key={m} value={m}>
                            {PAYMENT_METHOD_LABELS[m]}
                          </option>
                        ))}
                    </Select>
                    <input
                      type="number"
                      step="0.01"
                      value={p.amount}
                      onChange={(e) => setPaymentLineAmount(i, e.target.value)}
                      placeholder="0.00"
                      className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-sm font-mono focus:border-brand-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => fillRemainingOn(i)}
                      title="Fill remaining balance"
                      className="rounded-lg border border-slate-200 px-1.5 py-1.5 text-[10px] font-semibold text-slate-500 hover:border-brand-300 hover:text-brand-700"
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      onClick={() => removePaymentLine(i)}
                      disabled={payments.length <= 1}
                      className="px-1 text-slate-400 hover:text-danger-600 disabled:opacity-30"
                    >
                      ×
                    </button>
                  </div>
                  {p.method === "gift_voucher" && (
                    <input
                      type="text"
                      value={p.voucherCode ?? ""}
                      onChange={(e) => setPaymentLineVoucherCode(i, e.target.value)}
                      placeholder="Voucher code"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono focus:border-brand-500 focus:outline-none"
                    />
                  )}
                  </div>
                ))}
                <button type="button" onClick={addPaymentLine} className="text-xs font-semibold text-brand-700 hover:text-brand-800">
                  + Add payment method
                </button>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Remaining</span>
                  <span className={`font-mono font-semibold ${splitMismatch ? "text-danger-600" : "text-accent-600"}`}>
                    {splitRemaining.toLocaleString()}
                  </span>
                </div>
              </div>
            )}
            {hasCodPayment && (
              <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-semibold text-amber-800">Cash on delivery — courier will collect payment</p>
                <div>
                  <Label htmlFor="deliveryAddress">Delivery address</Label>
                  <input
                    id="deliveryAddress"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Where the courier should deliver"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label htmlFor="deliveryMobile">Customer mobile</Label>
                    <input
                      id="deliveryMobile"
                      value={deliveryMobile}
                      onChange={(e) => setDeliveryMobile(e.target.value)}
                      placeholder="07XXXXXXXX"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                    />
                  </div>
                  <div>
                    <Label htmlFor="courierProvider">Courier</Label>
                    <Select id="courierProvider" value={courierProvider} onChange={(e) => setCourierProvider(e.target.value)}>
                      <option value="manual">Not decided yet</option>
                      {enabledCourierProviders.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                          {p.value === "dhl" && dhlConfigured ? " (live booking)" : ""}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                {isLiveDhl ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label htmlFor="receiverName">Receiver name</Label>
                        <input
                          id="receiverName"
                          value={receiverName}
                          onChange={(e) => setReceiverName(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                        />
                      </div>
                      <div>
                        <Label htmlFor="receiverCity">City</Label>
                        <input
                          id="receiverCity"
                          value={receiverCity}
                          onChange={(e) => setReceiverCity(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                        />
                      </div>
                      <div>
                        <Label htmlFor="receiverPostalCode">Postal code</Label>
                        <input
                          id="receiverPostalCode"
                          value={receiverPostalCode}
                          onChange={(e) => setReceiverPostalCode(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                        />
                      </div>
                      <div>
                        <Label htmlFor="receiverCountryCode">Country code (ISO-2)</Label>
                        <input
                          id="receiverCountryCode"
                          value={receiverCountryCode}
                          onChange={(e) => setReceiverCountryCode(e.target.value.toUpperCase())}
                          maxLength={2}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-amber-700">
                      This books a real DHL Express shipment via their API and gets back an actual AWB tracking
                      number — no manual entry needed.
                    </p>
                  </>
                ) : (
                  <p className="text-[11px] text-amber-700">
                    This creates a shipment on the{" "}
                    <a href="/sales/shipments" className="underline" target="_blank" rel="noreferrer">
                      Shipments
                    </a>{" "}
                    page — enter the waybill number there once it&apos;s booked with the courier.
                  </p>
                )}
              </div>
            )}
            <Button
              type="button"
              onClick={checkout}
              disabled={pending || cart.length === 0 || (splitMode ? splitMismatch : tenderedTooLow) || codMissingAddress || codMissingDhlFields}
              size="lg"
              className="w-full"
            >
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
                {completedSale.paymentsSummary.length > 1 && (
                  <p>
                    Split: {completedSale.paymentsSummary.map((p) => `${PAYMENT_METHOD_LABELS[p.method]} ${p.amount.toLocaleString()}`).join(" + ")}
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

      {returnOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Customer Return</h2>
              <button type="button" onClick={() => setReturnOpen(false)} className="text-slate-400 hover:text-slate-600">
                ×
              </button>
            </div>

            {returnDone ? (
              <div className="space-y-3">
                <p className="rounded-lg border border-accent-200 bg-accent-50 px-3 py-2 text-sm text-accent-700">Return {returnDone} processed.</p>
                <Button type="button" className="w-full" onClick={() => setReturnOpen(false)}>
                  Close
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    autoFocus
                    placeholder="Invoice number (e.g. INV-HO-000027)"
                    value={returnDocNumber}
                    onChange={(e) => setReturnDocNumber(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") lookupReturnInvoice();
                    }}
                    className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                  <Button type="button" variant="outline" disabled={returnLookupPending} onClick={lookupReturnInvoice}>
                    {returnLookupPending ? "..." : "Find"}
                  </Button>
                </div>
                {returnLookupError && <p className="text-xs font-medium text-danger-600">{returnLookupError}</p>}

                {returnInvoice && !("error" in returnInvoice) && (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-500">
                      {returnInvoice.docNumber} · {returnInvoice.customerLabel}
                    </p>
                    <div className="max-h-56 space-y-2 overflow-y-auto">
                      {returnInvoice.lines.map((l) => (
                        <div key={l.productVariantId} className="flex items-center justify-between gap-2 text-sm">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-slate-800">{l.name}</p>
                            <p className="text-xs text-slate-500">
                              Sold {l.quantity} @ {l.unitPrice.toLocaleString()}
                            </p>
                          </div>
                          <input
                            type="number"
                            min={0}
                            max={l.quantity}
                            placeholder="Qty"
                            value={returnQuantities[l.productVariantId] ?? ""}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const clamped = raw === "" ? "" : String(Math.min(Math.max(Number(raw) || 0, 0), l.quantity));
                              setReturnQuantities((prev) => ({ ...prev, [l.productVariantId]: clamped }));
                            }}
                            className="w-20 rounded-md border border-slate-300 px-2 py-1 text-sm"
                          />
                        </div>
                      ))}
                    </div>
                    {returnSubmitError && <p className="text-xs font-medium text-danger-600">{returnSubmitError}</p>}
                    <Button type="button" className="w-full" disabled={returnSubmitPending} onClick={submitReturn}>
                      {returnSubmitPending ? "Processing..." : "Process return"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {tradeInOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Item Trade-In / Exchange</h2>
              <button type="button" onClick={() => setTradeInOpen(false)} className="text-slate-400 hover:text-slate-600">
                ×
              </button>
            </div>

            {tradeInDone ? (
              <div className="space-y-3">
                <p className="rounded-lg border border-accent-200 bg-accent-50 px-3 py-2 text-sm text-accent-700">
                  Item received into stock. Credit applied to this sale.
                </p>
                <Button type="button" className="w-full" onClick={() => setTradeInOpen(false)}>
                  Close
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <Label>Item taken in</Label>
                  <Select value={tradeInVariantId} onChange={(e) => setTradeInVariantId(e.target.value)}>
                    <option value="">Select a catalog item...</option>
                    {variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>Quantity</Label>
                    <input
                      type="number"
                      min={1}
                      value={tradeInQuantity}
                      onChange={(e) => setTradeInQuantity(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <Label>Trade-in value</Label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={tradeInValue}
                      onChange={(e) => setTradeInValue(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <Label>Condition grade</Label>
                  <Select value={tradeInCondition} onChange={(e) => setTradeInCondition(e.target.value as typeof tradeInCondition)}>
                    <option value="A">A — Like new</option>
                    <option value="B">B — Good</option>
                    <option value="C">C — Fair</option>
                    <option value="D">D — Poor</option>
                    <option value="scrap">Scrap / parts only</option>
                  </Select>
                </div>
                <div>
                  <Label>Serial / IMEI (optional)</Label>
                  <input
                    value={tradeInSerial}
                    onChange={(e) => setTradeInSerial(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <Label>ID / NIC on file (optional)</Label>
                  <input
                    value={tradeInIdNumber}
                    onChange={(e) => setTradeInIdNumber(e.target.value)}
                    placeholder="For anti-theft record-keeping"
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                {tradeInError && <p className="text-xs font-medium text-danger-600">{tradeInError}</p>}
                <Button type="button" className="w-full" disabled={tradeInPending} onClick={submitTradeIn}>
                  {tradeInPending ? "Processing..." : "Accept trade-in"}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {breakPackageOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Break Package / Sell Loose Quantity</h2>
              <button type="button" onClick={() => setBreakPackageOpen(false)} className="text-slate-400 hover:text-slate-600">
                ×
              </button>
            </div>

            {breakPackageResult !== null ? (
              <div className="space-y-3">
                <p className="rounded-lg border border-accent-200 bg-accent-50 px-3 py-2 text-sm text-accent-700">
                  Package broken — {breakPackageResult} loose unit(s) added to stock.
                </p>
                <Button type="button" className="w-full" onClick={() => setBreakPackageOpen(false)}>
                  Close
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <Label>Packaged item (bulk)</Label>
                  <Select value={breakPackageVariantId} onChange={(e) => setBreakPackageVariantId(e.target.value)}>
                    <option value="">Select the sealed/bulk item...</option>
                    {variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label>Loose item (sold individually)</Label>
                  <Select value={breakLooseVariantId} onChange={(e) => setBreakLooseVariantId(e.target.value)}>
                    <option value="">Select the loose-sale item...</option>
                    {variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>Packages to break</Label>
                    <input
                      type="number"
                      min={1}
                      value={breakPackageQuantity}
                      onChange={(e) => setBreakPackageQuantity(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <Label>Loose units per package</Label>
                    <input
                      type="number"
                      min={1}
                      value={breakUnitsPerPackage}
                      onChange={(e) => setBreakUnitsPerPackage(e.target.value)}
                      placeholder="e.g. 50"
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <Label>Package cost (optional, for costing the loose units)</Label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={breakPackageCost}
                    onChange={(e) => setBreakPackageCost(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                {breakPackageError && <p className="text-xs font-medium text-danger-600">{breakPackageError}</p>}
                <Button type="button" className="w-full" disabled={breakPackagePending} onClick={submitBreakPackage}>
                  {breakPackagePending ? "Processing..." : "Break package"}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
