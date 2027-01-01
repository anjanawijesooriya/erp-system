"use server";

import { revalidatePath } from "next/cache";
import { costingProjectInput, createCostingProject, setCostingProjectStatus } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createCostingProjectAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "project_costing");
  await assertCan(userId, PERMISSIONS.PROJECT_MANAGE);

  const parsed = costingProjectInput.safeParse({
    name: formData.get("name"),
    customerId: formData.get("customerId") || undefined,
    budget: formData.get("budget") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createCostingProject(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create project" };
  }

  revalidatePath("/sales/projects");
  return {};
}

export async function setCostingProjectStatusAction(projectId: string, status: "active" | "closed") {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "project_costing");
  await assertCan(userId, PERMISSIONS.PROJECT_MANAGE);

  try {
    await setCostingProjectStatus(tenantId, projectId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update project" };
  }

  revalidatePath("/sales/projects");
  return {};
}
