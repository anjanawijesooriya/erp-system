"use server";

import { revalidatePath } from "next/cache";
import { cancelProductionOrder, completeProductionOrder, createProductionOrder, getProductionOrder } from "@erp/core/manufacturing";
import { assertWarehouseAccessible } from "@erp/core/inventory";
import { assertCan, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { assertModule } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createProductionOrderAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertModule(tenantId, "manufacturing");

  const branchId = String(formData.get("branchId") ?? "");
  const warehouseId = String(formData.get("warehouseId") ?? "");
  const bomId = String(formData.get("bomId") ?? "");
  const plannedBatches = Number(formData.get("plannedBatches"));

  if (!branchId || !warehouseId || !bomId || !plannedBatches) {
    return { error: "All fields are required" };
  }
  if (!Number.isFinite(plannedBatches) || plannedBatches <= 0) {
    return { error: "Planned batches must be a positive number" };
  }

  try {
    await assertCan(userId, PERMISSIONS.PRODUCTION_ORDER_MANAGE, { branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), warehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  try {
    await createProductionOrder(tenantId, branchId, warehouseId, bomId, userId, plannedBatches);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create production order" };
  }
  revalidatePath("/manufacturing/production");
  return {};
}

export async function completeProductionOrderAction(
  productionOrderId: string,
  actualOutputQuantity: number,
  outputBatchNumber?: string,
) {
  const { tenantId, userId } = await requireSession();
  await assertModule(tenantId, "manufacturing");

  const order = await getProductionOrder(tenantId, productionOrderId);
  if (!order) throw new Error("Production order not found");
  await assertCan(userId, PERMISSIONS.PRODUCTION_ORDER_MANAGE, { branchId: order.branchId });

  if (!Number.isFinite(actualOutputQuantity) || actualOutputQuantity < 0) {
    throw new Error("Actual output quantity must be a non-negative number");
  }

  await completeProductionOrder(tenantId, userId, productionOrderId, actualOutputQuantity, outputBatchNumber);
  revalidatePath("/manufacturing/production");
  revalidatePath("/inventory");
}

export async function cancelProductionOrderAction(productionOrderId: string) {
  const { tenantId, userId } = await requireSession();
  await assertModule(tenantId, "manufacturing");

  const order = await getProductionOrder(tenantId, productionOrderId);
  if (!order) throw new Error("Production order not found");
  await assertCan(userId, PERMISSIONS.PRODUCTION_ORDER_MANAGE, { branchId: order.branchId });

  await cancelProductionOrder(tenantId, productionOrderId);
  revalidatePath("/manufacturing/production");
}
