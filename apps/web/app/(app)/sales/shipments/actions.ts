"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createShipment,
  setShipmentStatus,
  shipmentInput,
  markShipmentCodCollected,
  createDhlShipment,
  dhlShipmentInput,
  DhlApiError,
  DhlNotConfiguredError,
  getShipment,
} from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createShipmentAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "courier_integrations");
  try {
    await assertCan(userId, PERMISSIONS.SHIPMENT_MANAGE, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const parsed = shipmentInput.safeParse({
    customerId: formData.get("customerId"),
    branchId: formData.get("branchId") || undefined,
    invoiceId: formData.get("invoiceId") || undefined,
    courierName: formData.get("courierName"),
    provider: formData.get("provider") || undefined,
    trackingNumber: formData.get("trackingNumber") || undefined,
    destinationAddress: formData.get("destinationAddress") || undefined,
    customerMobile: formData.get("customerMobile") || undefined,
    codAmount: formData.get("codAmount") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createShipment(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create shipment" };
  }

  revalidatePath("/sales/shipments");
  return {};
}

export async function setShipmentStatusAction(
  shipmentId: string,
  status: "in_transit" | "delivered" | "failed",
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "courier_integrations");

  const shipment = await getShipment(tenantId, shipmentId);
  if (!shipment) return { error: "Shipment not found" };
  try {
    await assertCan(userId, PERMISSIONS.SHIPMENT_MANAGE, { branchId: shipment.branchId ?? undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await setShipmentStatus(tenantId, shipmentId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update shipment" };
  }

  revalidatePath("/sales/shipments");
  return {};
}

const bookDhlShipmentFormInput = dhlShipmentInput.extend({
  customerId: z.string().uuid(),
  branchId: z.string().uuid().optional(),
  invoiceId: z.string().uuid().optional(),
  codAmount: z.coerce.number().positive().optional(),
});

export async function bookDhlShipmentAction(
  _prevState: { error?: string; trackingNumber?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; trackingNumber?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "courier_integrations");
  try {
    await assertCan(userId, PERMISSIONS.SHIPMENT_MANAGE, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const parsed = bookDhlShipmentFormInput.safeParse({
    customerId: formData.get("customerId"),
    branchId: formData.get("branchId") || undefined,
    invoiceId: formData.get("invoiceId") || undefined,
    receiverName: formData.get("receiverName"),
    receiverPhone: formData.get("receiverPhone"),
    receiverEmail: formData.get("receiverEmail") || undefined,
    receiverAddressLine: formData.get("receiverAddressLine"),
    receiverCity: formData.get("receiverCity"),
    receiverPostalCode: formData.get("receiverPostalCode"),
    receiverCountryCode: formData.get("receiverCountryCode"),
    weightKg: formData.get("weightKg") || undefined,
    description: formData.get("description") || undefined,
    codAmount: formData.get("codAmount") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    const { trackingNumber } = await createDhlShipment(tenantId, parsed.data);

    await createShipment(tenantId, {
      customerId: parsed.data.customerId,
      branchId: parsed.data.branchId,
      invoiceId: parsed.data.invoiceId,
      courierName: "DHL Express",
      provider: "dhl",
      trackingNumber,
      destinationAddress: `${parsed.data.receiverAddressLine}, ${parsed.data.receiverCity} ${parsed.data.receiverPostalCode}, ${parsed.data.receiverCountryCode}`,
      customerMobile: parsed.data.receiverPhone,
      codAmount: parsed.data.codAmount,
    });

    revalidatePath("/sales/shipments");
    return { trackingNumber };
  } catch (err) {
    if (err instanceof DhlNotConfiguredError) return { error: err.message };
    if (err instanceof DhlApiError) return { error: `DHL rejected the shipment: ${err.message}` };
    return { error: err instanceof Error ? err.message : "Failed to book DHL shipment" };
  }
}

export async function markShipmentCodCollectedAction(shipmentId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "courier_integrations");

  const shipment = await getShipment(tenantId, shipmentId);
  if (!shipment) return { error: "Shipment not found" };
  try {
    await assertCan(userId, PERMISSIONS.SHIPMENT_MANAGE, { branchId: shipment.branchId ?? undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await markShipmentCodCollected(tenantId, userId, shipmentId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to mark COD as collected" };
  }

  revalidatePath("/sales/shipments");
  revalidatePath("/sales/invoices");
  return {};
}
