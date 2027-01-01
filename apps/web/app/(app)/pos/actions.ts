"use server";

import { revalidatePath } from "next/cache";
import {
  createPosSale,
  createSalesReturn,
  findSalesInvoiceByDocNumber,
  posSaleInput,
  salesReturnInput,
  DhlApiError,
  DhlNotConfiguredError,
} from "@erp/core/sales";
import { createCustomer, partyInput } from "@erp/core/parties";
import { closeRegister, discardHeldSale, getHeldSale, holdPosSale, openRegister, resumeHeldSale } from "@erp/core/pos";
import { assertWarehouseAccessible, createAdjustment } from "@erp/core/inventory";
import { assertCan, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function checkoutPosSaleAction(
  _prevState: { error?: string; docNumber?: string; total?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; docNumber?: string; total?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.POS_SELL, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const linesRaw = formData.get("lines");
  let lines: unknown;
  try {
    lines = JSON.parse(typeof linesRaw === "string" ? linesRaw : "[]");
  } catch {
    return { error: "Invalid cart data." };
  }

  const paymentsRaw = formData.get("payments");
  let payments: unknown;
  try {
    payments = JSON.parse(typeof paymentsRaw === "string" ? paymentsRaw : "[]");
  } catch {
    return { error: "Invalid payment data." };
  }

  const tradeInAdjustmentIdsRaw = formData.get("tradeInAdjustmentIds");
  let tradeInAdjustmentIds: unknown;
  try {
    tradeInAdjustmentIds = JSON.parse(typeof tradeInAdjustmentIdsRaw === "string" ? tradeInAdjustmentIdsRaw : "[]");
  } catch {
    return { error: "Invalid trade-in data." };
  }

  const customerId = formData.get("customerId");
  const parsed = posSaleInput.safeParse({
    branchId: formData.get("branchId"),
    warehouseId: formData.get("warehouseId"),
    customerId: customerId ? customerId : undefined,
    lines,
    discountPercent: formData.get("discountPercent") || undefined,
    extraChargeAmount: formData.get("extraChargeAmount") || undefined,
    tradeInAdjustmentIds,
    payments,
    deliveryAddress: formData.get("deliveryAddress") || undefined,
    deliveryMobile: formData.get("deliveryMobile") || undefined,
    courierProvider: formData.get("courierProvider") || undefined,
    receiverName: formData.get("receiverName") || undefined,
    receiverCity: formData.get("receiverCity") || undefined,
    receiverPostalCode: formData.get("receiverPostalCode") || undefined,
    receiverCountryCode: formData.get("receiverCountryCode") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), parsed.data.warehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  try {
    const invoice = await createPosSale(tenantId, userId, parsed.data);
    revalidatePath("/inventory");
    revalidatePath("/sales/invoices");
    revalidatePath("/sales/shipments");
    return { docNumber: invoice.docNumber, total: invoice.totalAmount };
  } catch (err) {
    if (err instanceof DhlNotConfiguredError) return { error: err.message };
    if (err instanceof DhlApiError) return { error: `DHL rejected the shipment: ${err.message}` };
    return { error: err instanceof Error ? err.message : "Checkout failed" };
  }
}

export async function holdSaleAction(
  _prevState: { error?: string; id?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; id?: string }> {
  const { tenantId, userId } = await requireSession();
  const branchId = String(formData.get("branchId") ?? "");
  try {
    await assertCan(userId, PERMISSIONS.POS_SELL, { branchId: branchId || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const customerId = formData.get("customerId");
  const method = String(formData.get("method") ?? "cash") as "cash" | "bank" | "cheque" | "card" | "online" | "koko" | "mintpay" | "payzy" | "amex";
  const tendered = formData.get("tendered");
  const overallDiscountPercent = Number(formData.get("overallDiscountPercent") ?? 0);

  let cart;
  try {
    cart = JSON.parse(String(formData.get("cart") ?? "[]"));
  } catch {
    return { error: "Invalid cart data." };
  }
  if (!Array.isArray(cart) || cart.length === 0) return { error: "Cart is empty." };

  let held;
  try {
    held = await holdPosSale(tenantId, userId, {
      branchId,
      customerId: customerId ? String(customerId) : undefined,
      method,
      tendered: tendered ? String(tendered) : undefined,
      overallDiscountPercent,
      cart,
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to hold sale" };
  }
  revalidatePath("/pos");
  return { id: held.id };
}

export async function resumeHeldSaleAction(id: string) {
  const { tenantId, userId } = await requireSession();
  const held = await getHeldSale(tenantId, id);
  if (!held) throw new Error("Held sale not found");
  await assertCan(userId, PERMISSIONS.POS_SELL, { branchId: held.branchId });
  const row = await resumeHeldSale(tenantId, id);
  revalidatePath("/pos");
  return {
    cart: row.cart as { productVariantId: string; name: string; sku: string; quantity: number; unitPrice: number; discountPercent: number }[],
    customerId: row.customerId ?? "",
    method: row.method as "cash" | "bank" | "cheque" | "card" | "online" | "koko" | "mintpay" | "payzy" | "amex",
    tendered: row.tendered ?? "",
    overallDiscountPercent: Number(row.overallDiscountPercent),
  };
}

export async function discardHeldSaleAction(id: string) {
  const { tenantId, userId } = await requireSession();
  const held = await getHeldSale(tenantId, id);
  if (!held) throw new Error("Held sale not found");
  await assertCan(userId, PERMISSIONS.POS_SELL, { branchId: held.branchId });
  await discardHeldSale(tenantId, id);
  revalidatePath("/pos");
}

export async function quickAddCustomerAction(
  _prevState: { error?: string; id?: string; label?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; id?: string; label?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.POS_SELL);

  const parsed = partyInput.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone") || undefined,
    email: formData.get("email") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    const customer = await createCustomer(tenantId, parsed.data);
    if (!customer) return { error: "Failed to create customer" };
    revalidatePath("/pos");
    return { id: customer.id, label: customer.name };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create customer" };
  }
}

export async function lookupInvoiceForReturnAction(
  docNumber: string,
): Promise<
  | { error: string }
  | {
      invoiceId: string;
      docNumber: string;
      customerId: string;
      customerLabel: string;
      lines: { productVariantId: string; name: string; sku: string; quantity: number; unitPrice: number }[];
    }
> {
  const { tenantId } = await requireSession();
  const invoice = await findSalesInvoiceByDocNumber(tenantId, docNumber.trim());
  if (!invoice) return { error: "No invoice found with that number." };

  return {
    invoiceId: invoice.id,
    docNumber: invoice.docNumber,
    customerId: invoice.customerId,
    customerLabel: invoice.customer?.name ?? "Walk-in customer",
    lines: invoice.lines.map((l) => ({
      productVariantId: l.productVariantId,
      name: l.productVariant?.name ?? "",
      sku: l.productVariant?.sku ?? "",
      quantity: Number(l.qty),
      unitPrice: Number(l.unitPrice),
    })),
  };
}

export async function posCustomerReturnAction(
  _prevState: { error?: string; docNumber?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; docNumber?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.POS_SELL, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const linesRaw = formData.get("lines");
  let lines: unknown;
  try {
    lines = JSON.parse(typeof linesRaw === "string" ? linesRaw : "[]");
  } catch {
    return { error: "Invalid return lines." };
  }

  const invoiceId = formData.get("invoiceId");
  const parsed = salesReturnInput.safeParse({
    branchId: formData.get("branchId"),
    warehouseId: formData.get("warehouseId"),
    customerId: formData.get("customerId"),
    invoiceId: typeof invoiceId === "string" && invoiceId ? invoiceId : undefined,
    returnDate: new Date().toISOString().slice(0, 10),
    reason: "customer_changed_mind",
    lines,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), parsed.data.warehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  try {
    const ret = await createSalesReturn(tenantId, userId, parsed.data);
    revalidatePath("/pos");
    revalidatePath("/sales/returns");
    return { docNumber: ret.docNumber };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to process return" };
  }
}

const TRADE_IN_CONDITIONS = ["A", "B", "C", "D", "scrap"] as const;

export async function processTradeInAction(
  _prevState: { error?: string; creditValue?: number; adjustmentId?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; creditValue?: number; adjustmentId?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.STOCK_ADJUST);

  const warehouseId = formData.get("warehouseId");
  const productVariantId = formData.get("productVariantId");
  const quantity = Number(formData.get("quantity") || 1);
  const tradeInValue = Number(formData.get("tradeInValue") || 0);
  const condition = formData.get("condition");
  const serialOrImei = formData.get("serialOrImei");
  const idNumber = formData.get("idNumber");

  if (typeof warehouseId !== "string" || !warehouseId) return { error: "Choose a warehouse." };
  if (typeof productVariantId !== "string" || !productVariantId) return { error: "Choose the traded-in item." };
  if (!Number.isFinite(quantity) || quantity <= 0) return { error: "Quantity must be greater than zero." };
  if (!Number.isFinite(tradeInValue) || tradeInValue < 0) return { error: "Trade-in value must be zero or more." };
  if (typeof condition !== "string" || !TRADE_IN_CONDITIONS.includes(condition as (typeof TRADE_IN_CONDITIONS)[number])) {
    return { error: "Choose a condition grade." };
  }

  try {
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), warehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  const noteParts = [`Trade-in intake — condition ${condition}`];
  if (typeof serialOrImei === "string" && serialOrImei.trim()) noteParts.push(`Serial/IMEI: ${serialOrImei.trim()}`);
  if (typeof idNumber === "string" && idNumber.trim()) noteParts.push(`ID on file: ${idNumber.trim()}`);

  try {
    const adjustment = await createAdjustment(tenantId, userId, {
      warehouseId,
      reason: "other",
      note: noteParts.join(" · "),
      lines: [{ productVariantId, quantityDelta: quantity, unitCost: tradeInValue / quantity }],
      tradeInCreditAmount: tradeInValue > 0 ? tradeInValue : undefined,
    });
    revalidatePath("/pos");
    revalidatePath("/inventory");
    return { creditValue: tradeInValue, adjustmentId: adjustment.id };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to process trade-in" };
  }
}

export async function breakPackageAction(
  _prevState: { error?: string; looseQuantity?: number } | undefined,
  formData: FormData,
): Promise<{ error?: string; looseQuantity?: number }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.STOCK_ADJUST);

  const warehouseId = formData.get("warehouseId");
  const packageVariantId = formData.get("packageVariantId");
  const looseVariantId = formData.get("looseVariantId");
  const packageQuantity = Number(formData.get("packageQuantity") || 0);
  const unitsPerPackage = Number(formData.get("unitsPerPackage") || 0);
  const packageCost = Number(formData.get("packageCost") || 0);

  if (typeof warehouseId !== "string" || !warehouseId) return { error: "Choose a warehouse." };
  if (typeof packageVariantId !== "string" || !packageVariantId) return { error: "Choose the packaged item." };
  if (typeof looseVariantId !== "string" || !looseVariantId) return { error: "Choose the loose item." };
  if (packageVariantId === looseVariantId) return { error: "Packaged item and loose item must be different." };
  if (!Number.isFinite(packageQuantity) || packageQuantity <= 0) return { error: "Package quantity must be greater than zero." };
  if (!Number.isFinite(unitsPerPackage) || unitsPerPackage <= 0) return { error: "Units per package must be greater than zero." };
  if (!Number.isFinite(packageCost) || packageCost < 0) return { error: "Package cost must be zero or more." };

  const looseQuantity = packageQuantity * unitsPerPackage;
  const totalCost = packageQuantity * packageCost;
  const looseUnitCost = looseQuantity > 0 ? totalCost / looseQuantity : 0;

  try {
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), warehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  try {
    await createAdjustment(tenantId, userId, {
      warehouseId,
      reason: "other",
      note: `Break package — ${packageQuantity} package(s) → ${looseQuantity} loose unit(s)`,
      lines: [
        { productVariantId: packageVariantId, quantityDelta: -packageQuantity, unitCost: packageCost },
        { productVariantId: looseVariantId, quantityDelta: looseQuantity, unitCost: looseUnitCost },
      ],
    });
    revalidatePath("/pos");
    revalidatePath("/inventory");
    return { looseQuantity };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to break package" };
  }
}

export async function openRegisterAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  const branchId = String(formData.get("branchId") ?? "");
  try {
    await assertCan(userId, PERMISSIONS.POS_SELL, { branchId: branchId || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const openingBalance = Number(formData.get("openingBalance"));
  const note = String(formData.get("note") ?? "") || undefined;

  if (!branchId || !Number.isFinite(openingBalance) || openingBalance < 0) {
    return { error: "Branch and a valid opening balance are required." };
  }

  try {
    await openRegister(tenantId, branchId, userId, openingBalance, note);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to open register" };
  }
  revalidatePath("/pos");
  return {};
}

export async function closeRegisterAction(
  _prevState: { error?: string; expected?: string; counted?: string; variance?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; expected?: string; counted?: string; variance?: string }> {
  const { tenantId, userId } = await requireSession();
  const branchId = String(formData.get("branchId") ?? "");
  try {
    await assertCan(userId, PERMISSIONS.POS_SELL, { branchId: branchId || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const countedBalance = Number(formData.get("countedBalance"));
  const note = String(formData.get("note") ?? "") || undefined;

  if (!branchId || !Number.isFinite(countedBalance) || countedBalance < 0) {
    return { error: "A valid counted balance is required." };
  }

  let closed;
  try {
    closed = await closeRegister(tenantId, branchId, userId, countedBalance, note);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to close register" };
  }
  revalidatePath("/pos");
  return {
    expected: closed.expectedClosingBalance ?? undefined,
    counted: closed.closingCountedBalance ?? undefined,
    variance: closed.variance ?? undefined,
  };
}
