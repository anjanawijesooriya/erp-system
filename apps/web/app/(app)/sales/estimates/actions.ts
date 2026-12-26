"use server";

import { revalidatePath } from "next/cache";
import { createEstimate, estimateInput, setEstimateStatus } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createEstimateAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "estimates");
  await assertCan(userId, PERMISSIONS.ESTIMATE_MANAGE);

  const parsed = estimateInput.safeParse({
    customerId: formData.get("customerId"),
    description: formData.get("description"),
    amount: formData.get("amount"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createEstimate(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create estimate" };
  }

  revalidatePath("/sales/estimates");
  return {};
}

export async function setEstimateStatusAction(
  estimateId: string,
  status: "approved" | "rejected",
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "estimates");
  await assertCan(userId, PERMISSIONS.ESTIMATE_MANAGE);

  try {
    await setEstimateStatus(tenantId, estimateId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update estimate" };
  }

  revalidatePath("/sales/estimates");
  return {};
}
