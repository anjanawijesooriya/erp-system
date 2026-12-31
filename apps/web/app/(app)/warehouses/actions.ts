"use server";

import { revalidatePath } from "next/cache";
import { createWarehouse, warehouseInput, grantWarehouseBranchAccess, revokeWarehouseBranchAccess, assertWarehouseAccessible } from "@erp/core/inventory";
import { createBranch, branchInput, setBranchStockSyncMode, syncBranchStock, syncAllBranches, BRANCH_STOCK_SYNC_MODES } from "@erp/core/tenants";
import { assertCan, assertCanTenantWide, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createWarehouseAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();

  const parsed = warehouseInput.safeParse({
    branchId: formData.get("branchId"),
    name: formData.get("name"),
    code: formData.get("code"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await assertCan(userId, PERMISSIONS.WAREHOUSE_MANAGE, { branchId: parsed.data.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await createWarehouse(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create warehouse" };
  }

  revalidatePath("/warehouses");
  return {};
}

export async function grantWarehouseAccessAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  const warehouseId = String(formData.get("warehouseId") ?? "");
  const branchId = String(formData.get("branchId") ?? "");
  if (!warehouseId || !branchId) return { error: "Choose a warehouse and a branch." };

  try {
    await assertCan(userId, PERMISSIONS.WAREHOUSE_MANAGE, { branchId });
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), warehouseId);
  } catch {
    return { error: "You don't have access to that branch or warehouse." };
  }

  try {
    await grantWarehouseBranchAccess(tenantId, warehouseId, branchId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to share warehouse" };
  }

  revalidatePath("/warehouses");
  return {};
}

export async function revokeWarehouseAccessAction(warehouseId: string, branchId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.WAREHOUSE_MANAGE, { branchId });
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), warehouseId);
  } catch {
    return { error: "You don't have access to that branch or warehouse." };
  }

  try {
    await revokeWarehouseBranchAccess(tenantId, warehouseId, branchId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to remove access" };
  }

  revalidatePath("/warehouses");
  return {};
}

export async function createBranchAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.WAREHOUSE_MANAGE);

  const parsed = branchInput.safeParse({
    name: formData.get("name"),
    code: formData.get("code"),
    address: formData.get("address") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createBranch(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create branch" };
  }

  revalidatePath("/warehouses");
  revalidatePath("/", "layout");
  return {};
}

export async function setBranchSyncModeAction(branchId: string, mode: string) {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.WAREHOUSE_MANAGE, { branchId });
  if (!BRANCH_STOCK_SYNC_MODES.includes(mode as (typeof BRANCH_STOCK_SYNC_MODES)[number])) {
    throw new Error("Invalid sync mode");
  }
  await setBranchStockSyncMode(tenantId, branchId, mode as (typeof BRANCH_STOCK_SYNC_MODES)[number]);
  revalidatePath("/warehouses");
}

export async function syncBranchNowAction(branchId: string): Promise<{ error?: string; syncedVariantCount?: number }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.WAREHOUSE_MANAGE, { branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }
  try {
    const result = await syncBranchStock(tenantId, branchId, userId);
    revalidatePath("/warehouses");
    revalidatePath("/inventory");
    return result;
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Sync failed" };
  }
}

export async function syncAllBranchesAction(): Promise<{ error?: string; syncedCount?: number }> {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.WAREHOUSE_MANAGE);
  try {
    const results = await syncAllBranches(tenantId, userId);
    revalidatePath("/warehouses");
    revalidatePath("/inventory");
    return { syncedCount: results.length };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Sync failed" };
  }
}
