"use server";

import { revalidatePath } from "next/cache";
import { createPurchaseOrder, purchaseOrderInput, cancelPurchaseOrder, getPurchaseOrder } from "@erp/core/purchasing";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createPurchaseOrderAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.PURCHASE_ORDER_CREATE, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const linesRaw = formData.get("lines");
  let lines: unknown;
  try {
    lines = JSON.parse(typeof linesRaw === "string" ? linesRaw : "[]");
  } catch {
    return { error: "Invalid line items." };
  }

  const parsed = purchaseOrderInput.safeParse({
    branchId: formData.get("branchId"),
    supplierId: formData.get("supplierId"),
    orderDate: formData.get("orderDate"),
    expectedDate: formData.get("expectedDate") || undefined,
    note: formData.get("note") || undefined,
    lines,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createPurchaseOrder(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create purchase order" };
  }

  revalidatePath("/purchasing/orders");
  return {};
}

export async function cancelPurchaseOrderAction(purchaseOrderId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();

  const order = await getPurchaseOrder(tenantId, purchaseOrderId);
  if (!order) return { error: "Purchase order not found" };
  try {
    await assertCan(userId, PERMISSIONS.PURCHASE_ORDER_CANCEL, { branchId: order.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await cancelPurchaseOrder(tenantId, purchaseOrderId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to cancel purchase order" };
  }

  revalidatePath("/purchasing/orders");
  revalidatePath("/purchasing/grn");
  return {};
}
