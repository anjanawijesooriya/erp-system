"use server";

import { revalidatePath } from "next/cache";
import { createShipment, setShipmentStatus, shipmentInput } from "@erp/core/sales";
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
    courierName: formData.get("courierName"),
    trackingNumber: formData.get("trackingNumber") || undefined,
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
