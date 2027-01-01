"use server";

import { revalidatePath } from "next/cache";
import { advancedCustomerInput, createCustomer, setCustomerActive } from "@erp/core/parties";
import { importCustomersFromExcel } from "@erp/core/import";
import { assertCanTenantWide, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

const BRANCH_ACCESS_ERROR = "Only staff with access to all branches can manage customers.";

export async function createCustomerAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.CUSTOMER_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  const parsed = advancedCustomerInput.safeParse({
    code: formData.get("code") || undefined,
    name: formData.get("name"),
    phone: formData.get("phone") || undefined,
    email: formData.get("email") || undefined,
    address: formData.get("address") || undefined,
    taxId: formData.get("taxId") || undefined,
    creditLimit: formData.get("creditLimit") || undefined,
    creditTermDays: formData.get("creditTermDays") || undefined,
    pricingCategory: formData.get("pricingCategory") || undefined,
    customerCategory: formData.get("customerCategory") || undefined,
    distributionRoute: formData.get("distributionRoute") || undefined,
    customerIndexNumber: formData.get("customerIndexNumber") || undefined,
    defaultDiscountPercent: formData.get("defaultDiscountPercent") || undefined,
    gpsLat: formData.get("gpsLat") || undefined,
    gpsLng: formData.get("gpsLng") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createCustomer(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create customer" };
  }

  revalidatePath("/customers");
  return {};
}

export async function importCustomersAction(
  _prevState: { error?: string; summary?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; summary?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.CUSTOMER_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose an .xlsx file first." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await importCustomersFromExcel(tenantId, buffer);
  revalidatePath("/customers");

  const summary = `${result.created} created, ${result.errors.length} error(s).`;
  if (result.errors.length > 0) {
    const detail = result.errors
      .slice(0, 5)
      .map((e) => `row ${e.row}: ${e.message}`)
      .join(" | ");
    return { summary: `${summary} ${detail}` };
  }
  return { summary };
}

export async function deleteCustomerAction(customerId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCanTenantWide(userId, PERMISSIONS.CUSTOMER_MANAGE);
  } catch {
    return { error: BRANCH_ACCESS_ERROR };
  }
  try {
    await setCustomerActive(tenantId, customerId, false, userId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete customer" };
  }
  revalidatePath("/customers");
  revalidatePath("/settings/recycle-bin");
  return {};
}
