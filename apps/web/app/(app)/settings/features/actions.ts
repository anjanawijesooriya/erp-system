"use server";

import { revalidatePath } from "next/cache";
import { setTenantFeature, TENANT_FEATURE_KEYS, type TenantFeatureKey } from "@erp/core/plans";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function toggleTenantFeatureAction(
  feature: TenantFeatureKey,
  enabled: boolean,
): Promise<{ error?: string }> {
  if (!TENANT_FEATURE_KEYS.includes(feature)) {
    return { error: "Unknown feature." };
  }

  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE);

  await setTenantFeature(tenantId, feature, enabled);
  revalidatePath("/settings/features");
  revalidatePath("/", "layout");
  return {};
}
