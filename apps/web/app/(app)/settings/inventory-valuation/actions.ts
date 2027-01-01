"use server";

import { revalidatePath } from "next/cache";
import { setInventoryValuationMethod, INVENTORY_VALUATION_METHODS } from "@erp/core/tenants";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function setValuationMethodAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE);

  const method = formData.get("method");
  if (typeof method !== "string" || !INVENTORY_VALUATION_METHODS.includes(method as (typeof INVENTORY_VALUATION_METHODS)[number])) {
    return { error: "Invalid valuation method" };
  }

  await setInventoryValuationMethod(tenantId, method as (typeof INVENTORY_VALUATION_METHODS)[number]);
  revalidatePath("/settings/inventory-valuation");
  revalidatePath("/dashboard");
  revalidatePath("/warehouses");
  return {};
}
