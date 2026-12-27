"use server";

import { revalidatePath } from "next/cache";
import { createShipment, setShipmentStatus, shipmentInput, markShipmentCodCollected } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createShipmentAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "courier_integrations");
  await assertCan(userId, PERMISSIONS.SHIPMENT_MANAGE);

  const parsed = shipmentInput.safeParse({
    customerId: formData.get("customerId"),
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
  await assertCan(userId, PERMISSIONS.SHIPMENT_MANAGE);

  try {
    await setShipmentStatus(tenantId, shipmentId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update shipment" };
  }

  revalidatePath("/sales/shipments");
  return {};
}

export async function markShipmentCodCollectedAction(shipmentId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "courier_integrations");
  await assertCan(userId, PERMISSIONS.SHIPMENT_MANAGE);

  try {
    await markShipmentCodCollected(tenantId, userId, shipmentId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to mark COD as collected" };
  }

  revalidatePath("/sales/shipments");
  revalidatePath("/sales/invoices");
  return {};
}
