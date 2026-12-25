"use server";

import { revalidatePath } from "next/cache";
import { loyaltyEntryInput, recordLoyaltyEntry } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function recordLoyaltyEntryAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "loyalty_program");
  await assertCan(userId, PERMISSIONS.LOYALTY_MANAGE);

  const parsed = loyaltyEntryInput.safeParse({
    customerId: formData.get("customerId"),
    type: formData.get("type"),
    points: formData.get("points"),
    note: formData.get("note") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await recordLoyaltyEntry(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to record loyalty entry" };
  }

  revalidatePath("/sales/loyalty");
  return {};
}
