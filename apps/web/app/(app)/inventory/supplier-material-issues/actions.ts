"use server";

import { revalidatePath } from "next/cache";
import {
  addSupplierMaterialIssueLine,
  createSupplierMaterialIssue,
  getSupplierMaterialIssue,
  supplierMaterialIssueInput,
  supplierMaterialIssueLineInput,
  setSupplierMaterialIssueStatus,
  assertWarehouseAccessible,
} from "@erp/core/inventory";
import { assertCan, getUserAccessibleBranchIds, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createSupplierMaterialIssueAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "subcontracting");
  await assertCan(userId, PERMISSIONS.SUPPLIER_MATERIAL_ISSUE_MANAGE);

  const parsed = supplierMaterialIssueInput.safeParse({
    supplierId: formData.get("supplierId"),
    warehouseId: formData.get("warehouseId"),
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
    await createSupplierMaterialIssue(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create supplier material issue" };
  }

  revalidatePath("/inventory/supplier-material-issues");
  return {};
}

export async function addSupplierMaterialIssueLineAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "subcontracting");
  await assertCan(userId, PERMISSIONS.SUPPLIER_MATERIAL_ISSUE_MANAGE);

  const issueId = formData.get("issueId");
  if (typeof issueId !== "string" || !issueId) return { error: "Missing supplier material issue." };

  const parsed = supplierMaterialIssueLineInput.safeParse({
    productVariantId: formData.get("productVariantId"),
    qty: formData.get("qty"),
    unitCost: formData.get("unitCost"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  const issue = await getSupplierMaterialIssue(tenantId, issueId);
  if (!issue) return { error: "Supplier material issue not found" };
  try {
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), issue.warehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  try {
    await addSupplierMaterialIssueLine(tenantId, userId, issueId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to add line" };
  }

  revalidatePath("/inventory/supplier-material-issues");
  revalidatePath("/inventory");
  return {};
}

export async function setSupplierMaterialIssueStatusAction(
  issueId: string,
  status: "partially_settled" | "fully_settled" | "cancelled",
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "subcontracting");
  await assertCan(userId, PERMISSIONS.SUPPLIER_MATERIAL_ISSUE_MANAGE);

  const issue = await getSupplierMaterialIssue(tenantId, issueId);
  if (!issue) return { error: "Supplier material issue not found" };
  try {
    await assertWarehouseAccessible(tenantId, await getUserAccessibleBranchIds(userId), issue.warehouseId);
  } catch {
    return { error: "You don't have access to that warehouse." };
  }

  try {
    await setSupplierMaterialIssueStatus(tenantId, issueId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update supplier material issue" };
  }

  revalidatePath("/inventory/supplier-material-issues");
  return {};
}
