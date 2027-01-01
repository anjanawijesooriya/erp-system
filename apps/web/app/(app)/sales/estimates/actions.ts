"use server";

import { revalidatePath } from "next/cache";
import {
  addEstimateLine,
  convertEstimateToInvoice,
  createEstimate,
  estimateInput,
  estimateLineInput,
  getEstimate,
  removeEstimateLine,
  setEstimateStatus,
} from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createEstimateAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "estimates");
  try {
    await assertCan(userId, PERMISSIONS.ESTIMATE_MANAGE, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const parsed = estimateInput.safeParse({
    customerId: formData.get("customerId"),
    branchId: formData.get("branchId") || undefined,
    description: formData.get("description"),
    amount: formData.get("amount"),
    insuranceCompany: formData.get("insuranceCompany") || undefined,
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

export async function addEstimateLineAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "estimates");

  const estimateId = formData.get("estimateId");
  if (typeof estimateId !== "string" || !estimateId) return { error: "Missing estimate." };

  const estimate = await getEstimate(tenantId, estimateId);
  if (!estimate) return { error: "Estimate not found" };
  try {
    await assertCan(userId, PERMISSIONS.ESTIMATE_MANAGE, { branchId: estimate.branchId ?? undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const parsed = estimateLineInput.safeParse({
    description: formData.get("description"),
    qty: formData.get("qty") || undefined,
    unitPrice: formData.get("unitPrice") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await addEstimateLine(tenantId, estimateId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to add line" };
  }

  revalidatePath("/sales/estimates");
  return {};
}

export async function removeEstimateLineAction(estimateId: string, lineId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "estimates");

  const estimate = await getEstimate(tenantId, estimateId);
  if (!estimate) return { error: "Estimate not found" };
  try {
    await assertCan(userId, PERMISSIONS.ESTIMATE_MANAGE, { branchId: estimate.branchId ?? undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await removeEstimateLine(tenantId, estimateId, lineId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to remove line" };
  }

  revalidatePath("/sales/estimates");
  return {};
}

export async function convertEstimateToInvoiceAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "estimates");

  const estimateId = formData.get("estimateId");
  const productVariantId = formData.get("productVariantId");
  const branchId = formData.get("branchId");
  if (typeof estimateId !== "string" || !estimateId) return { error: "Missing estimate." };
  if (typeof productVariantId !== "string" || !productVariantId) return { error: "Select a product/service to bill it as." };
  if (typeof branchId !== "string" || !branchId) return { error: "Select a branch." };

  try {
    await assertCan(userId, PERMISSIONS.SALES_INVOICE_CREATE, { branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await convertEstimateToInvoice(tenantId, userId, estimateId, productVariantId, branchId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to convert estimate to invoice" };
  }

  revalidatePath("/sales/estimates");
  revalidatePath("/sales/invoices");
  return {};
}

export async function setEstimateStatusAction(
  estimateId: string,
  status: "approved" | "rejected",
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "estimates");

  const estimate = await getEstimate(tenantId, estimateId);
  if (!estimate) return { error: "Estimate not found" };
  try {
    await assertCan(userId, PERMISSIONS.ESTIMATE_MANAGE, { branchId: estimate.branchId ?? undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await setEstimateStatus(tenantId, estimateId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update estimate" };
  }

  revalidatePath("/sales/estimates");
  return {};
}
