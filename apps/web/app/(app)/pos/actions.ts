"use server";

import { revalidatePath } from "next/cache";
import { createPosSale, posSaleInput } from "@erp/core/sales";
import { closeRegister, discardHeldSale, holdPosSale, openRegister, resumeHeldSale } from "@erp/core/pos";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function checkoutPosSaleAction(
  _prevState: { error?: string; docNumber?: string; total?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; docNumber?: string; total?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.POS_SELL);

  const linesRaw = formData.get("lines");
  let lines: unknown;
  try {
    lines = JSON.parse(typeof linesRaw === "string" ? linesRaw : "[]");
  } catch {
    return { error: "Invalid cart data." };
  }

  const customerId = formData.get("customerId");
  const parsed = posSaleInput.safeParse({
    branchId: formData.get("branchId"),
    warehouseId: formData.get("warehouseId"),
    customerId: customerId ? customerId : undefined,
    method: formData.get("method"),
    lines,
    discountPercent: formData.get("discountPercent") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    const invoice = await createPosSale(tenantId, userId, parsed.data);
    revalidatePath("/inventory");
    revalidatePath("/sales/invoices");
    return { docNumber: invoice.docNumber, total: invoice.totalAmount };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Checkout failed" };
  }
}

export async function holdSaleAction(
  _prevState: { error?: string; id?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; id?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.POS_SELL);

  const branchId = String(formData.get("branchId") ?? "");
  const customerId = formData.get("customerId");
  const method = String(formData.get("method") ?? "cash") as "cash" | "bank" | "cheque";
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
  await assertCan(userId, PERMISSIONS.POS_SELL);
  const row = await resumeHeldSale(tenantId, id);
  revalidatePath("/pos");
  return {
    cart: row.cart as { productVariantId: string; name: string; sku: string; quantity: number; unitPrice: number; discountPercent: number }[],
    customerId: row.customerId ?? "",
    method: row.method as "cash" | "bank" | "cheque",
    tendered: row.tendered ?? "",
    overallDiscountPercent: Number(row.overallDiscountPercent),
  };
}

export async function discardHeldSaleAction(id: string) {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.POS_SELL);
  await discardHeldSale(tenantId, id);
  revalidatePath("/pos");
}

export async function openRegisterAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.POS_SELL);

  const branchId = String(formData.get("branchId") ?? "");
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
  await assertCan(userId, PERMISSIONS.POS_SELL);

  const branchId = String(formData.get("branchId") ?? "");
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
