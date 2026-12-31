"use server";

import { revalidatePath } from "next/cache";
import {
  approveSparePartRequest,
  createSparePartRequest,
  getSparePartRequest,
  issueSparePartRequest,
  rejectSparePartRequest,
  sparePartRequestInput,
} from "@erp/core/sales";
import { assertWarehouseAccessible } from "@erp/core/inventory";
import { assertCan, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createSparePartRequestAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "service_jobs");
  await assertCan(userId, PERMISSIONS.SPARE_PART_REQUEST_MANAGE);

  const parsed = sparePartRequestInput.safeParse({
    serviceJobId: formData.get("serviceJobId"),
    productVariantId: formData.get("productVariantId"),
    warehouseId: formData.get("warehouseId"),
    requestedQty: formData.get("requestedQty"),
    technicianUserId: formData.get("technicianUserId") || undefined,
    note: formData.get("note") || undefined,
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
    await createSparePartRequest(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create request" };
  }

  revalidatePath("/inventory/spare-part-requests");
  return {};
}

export async function approveSparePartRequestAction(requestId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "service_jobs");
  await assertCan(userId, PERMISSIONS.SPARE_PART_REQUEST_APPROVE);

  const request = await getSparePartRequest(tenantId, requestId);
  if (!request) return { error: "Spare part request not found" };
  try {
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), request.warehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  try {
    await approveSparePartRequest(tenantId, requestId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to approve request" };
  }

  revalidatePath("/inventory/spare-part-requests");
  return {};
}

export async function rejectSparePartRequestAction(requestId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "service_jobs");
  await assertCan(userId, PERMISSIONS.SPARE_PART_REQUEST_APPROVE);

  const request = await getSparePartRequest(tenantId, requestId);
  if (!request) return { error: "Spare part request not found" };
  try {
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), request.warehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  try {
    await rejectSparePartRequest(tenantId, requestId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to reject request" };
  }

  revalidatePath("/inventory/spare-part-requests");
  return {};
}

export async function issueSparePartRequestAction(requestId: string, unitPrice: number): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "service_jobs");
  await assertCan(userId, PERMISSIONS.SPARE_PART_REQUEST_APPROVE);

  const request = await getSparePartRequest(tenantId, requestId);
  if (!request) return { error: "Spare part request not found" };
  try {
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), request.warehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  try {
    await issueSparePartRequest(tenantId, userId, requestId, unitPrice);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to issue request" };
  }

  revalidatePath("/inventory/spare-part-requests");
  revalidatePath("/sales/service-jobs");
  revalidatePath("/inventory");
  return {};
}
