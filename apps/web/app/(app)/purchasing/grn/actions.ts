"use server";

import { revalidatePath } from "next/cache";
import { createGrn, grnInput } from "@erp/core/purchasing";
import { assertWarehouseAccessible } from "@erp/core/inventory";
import { assertCan, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createGrnAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.GRN_CREATE, { branchId: (formData.get("branchId") as string) || undefined });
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

  const parsed = grnInput.safeParse({
    branchId: formData.get("branchId"),
    warehouseId: formData.get("warehouseId"),
    supplierId: formData.get("supplierId"),
    purchaseOrderId: formData.get("purchaseOrderId") || undefined,
    receivedDate: formData.get("receivedDate"),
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
    await createGrn(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create GRN" };
  }

  revalidatePath("/purchasing/grn");
  revalidatePath("/inventory");
  return {};
}
