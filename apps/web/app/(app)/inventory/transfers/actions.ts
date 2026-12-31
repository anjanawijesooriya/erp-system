"use server";

import { revalidatePath } from "next/cache";
import { createTransfer, transferInput, assertWarehouseAccessible } from "@erp/core/inventory";
import { assertCan, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createTransferAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.STOCK_TRANSFER);

  const linesRaw = formData.get("lines");
  let lines: unknown;
  try {
    lines = JSON.parse(typeof linesRaw === "string" ? linesRaw : "[]");
  } catch {
    return { error: "Invalid line items." };
  }

  const parsed = transferInput.safeParse({
    fromWarehouseId: formData.get("fromWarehouseId"),
    toWarehouseId: formData.get("toWarehouseId"),
    note: formData.get("note") || undefined,
    lines,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    const accessibleBranchIds = await getUserAccessibleBranchIds(userId);
    await assertWarehouseAccessible(tenantId, accessibleBranchIds, parsed.data.fromWarehouseId);
    await assertWarehouseAccessible(tenantId, accessibleBranchIds, parsed.data.toWarehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  try {
    await createTransfer(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create transfer" };
  }

  revalidatePath("/inventory/transfers");
  revalidatePath("/inventory");
  return {};
}
