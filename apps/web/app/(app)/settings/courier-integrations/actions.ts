"use server";

import { revalidatePath } from "next/cache";
import { upsertCourierIntegration, courierIntegrationInput } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function saveCourierIntegrationAction(
  _prevState: { error?: string; success?: boolean } | undefined,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE);

  const parsed = courierIntegrationInput.safeParse({
    provider: formData.get("provider"),
    enabled: formData.get("enabled") === "true",
    clientId: formData.get("clientId") || undefined,
    apiKey: formData.get("apiKey") || undefined,
    defaultParcelWeightKg: formData.get("defaultParcelWeightKg") || undefined,
    defaultParcelDescription: formData.get("defaultParcelDescription") || undefined,
    accountNumber: formData.get("accountNumber") || undefined,
    sandboxMode: formData.get("sandboxMode") ? formData.get("sandboxMode") === "true" : undefined,
    shipperName: formData.get("shipperName") || undefined,
    shipperPhone: formData.get("shipperPhone") || undefined,
    shipperEmail: formData.get("shipperEmail") || undefined,
    shipperAddressLine: formData.get("shipperAddressLine") || undefined,
    shipperCity: formData.get("shipperCity") || undefined,
    shipperPostalCode: formData.get("shipperPostalCode") || undefined,
    shipperCountryCode: formData.get("shipperCountryCode") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  await upsertCourierIntegration(tenantId, parsed.data);
  revalidatePath("/settings/courier-integrations");
  revalidatePath("/sales/shipments");
  return { success: true };
}
