"use server";

import { revalidatePath } from "next/cache";
import {
  addMaterialIssueLine,
  createMaterialIssue,
  materialIssueInput,
  materialIssueLineInput,
  setMaterialIssueStatus,
} from "@erp/core/inventory";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createMaterialIssueAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "project_costing");
  await assertCan(userId, PERMISSIONS.MATERIAL_ISSUE_MANAGE);

  const parsed = materialIssueInput.safeParse({
    projectId: formData.get("projectId") || undefined,
    customerId: formData.get("customerId") || undefined,
    warehouseId: formData.get("warehouseId"),
    note: formData.get("note") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createMaterialIssue(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create material issue" };
  }

  revalidatePath("/inventory/material-issues");
  return {};
}

export async function addMaterialIssueLineAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "project_costing");
  await assertCan(userId, PERMISSIONS.MATERIAL_ISSUE_MANAGE);

  const issueId = formData.get("issueId");
  if (typeof issueId !== "string" || !issueId) return { error: "Missing material issue." };

  const parsed = materialIssueLineInput.safeParse({
    productVariantId: formData.get("productVariantId"),
    qty: formData.get("qty"),
    unitCost: formData.get("unitCost"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await addMaterialIssueLine(tenantId, userId, issueId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to add line" };
  }

  revalidatePath("/inventory/material-issues");
  revalidatePath("/inventory");
  return {};
}

export async function setMaterialIssueStatusAction(
  issueId: string,
  status: "partially_invoiced" | "fully_invoiced",
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "project_costing");
  await assertCan(userId, PERMISSIONS.MATERIAL_ISSUE_MANAGE);

  try {
    await setMaterialIssueStatus(tenantId, issueId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update material issue" };
  }

  revalidatePath("/inventory/material-issues");
  return {};
}
