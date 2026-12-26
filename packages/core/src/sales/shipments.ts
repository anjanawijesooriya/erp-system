import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { shipments } from "@erp/db/schema";

export const shipmentInput = z.object({
  customerId: z.string().uuid(),
  courierName: z.string().min(1),
  trackingNumber: z.string().optional(),
});
export type ShipmentInput = z.infer<typeof shipmentInput>;

export async function listShipments(tenantId: string) {
  return db.query.shipments.findMany({
    where: eq(shipments.tenantId, tenantId),
    orderBy: desc(shipments.createdAt),
    with: { customer: true },
  });
}

export async function createShipment(tenantId: string, input: ShipmentInput) {
  const [shipment] = await db
    .insert(shipments)
    .values({
      tenantId,
      customerId: input.customerId,
      courierName: input.courierName,
      trackingNumber: input.trackingNumber,
    })
    .returning();
  if (!shipment) throw new Error("Failed to create shipment");
  return shipment;
}

export async function setShipmentStatus(
  tenantId: string,
  shipmentId: string,
  status: "in_transit" | "delivered" | "failed",
) {
  const existing = await db.query.shipments.findFirst({
    where: and(eq(shipments.id, shipmentId), eq(shipments.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Shipment not found");

  const [updated] = await db
    .update(shipments)
    .set({ status, updatedAt: new Date() })
    .where(eq(shipments.id, shipmentId))
    .returning();
  return updated;
}
