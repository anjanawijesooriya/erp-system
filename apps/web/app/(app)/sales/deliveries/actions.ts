"use server";

import { revalidatePath } from "next/cache";
import { createDelivery, deliveryInput, getDelivery, setDeliveryStatus } from "@erp/core/sales";
import { assertWarehouseAccessible } from "@erp/core/inventory";
import { assertCan, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createDeliveryAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.DELIVERY_CREATE, { branchId: (formData.get("branchId") as string) || undefined });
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

  const parsed = deliveryInput.safeParse({
    branchId: formData.get("branchId"),
    warehouseId: formData.get("warehouseId"),
    customerId: formData.get("customerId"),
    invoiceId: formData.get("invoiceId") || undefined,
    deliveryDate: formData.get("deliveryDate"),
    note: formData.get("note") || undefined,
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
    await createDelivery(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create delivery" };
  }

  revalidatePath("/sales/deliveries");
  revalidatePath("/inventory");
  return {};
}

export async function setDeliveryStatusAction(
  deliveryId: string,
  status: "dispatched" | "delivered" | "returned",
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();

  const delivery = await getDelivery(tenantId, deliveryId);
  if (!delivery) return { error: "Delivery not found" };
  try {
    await assertCan(userId, PERMISSIONS.DELIVERY_CREATE, { branchId: delivery.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await setDeliveryStatus(tenantId, deliveryId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update delivery" };
  }

  revalidatePath("/sales/deliveries");
  return {};
}
