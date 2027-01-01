import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { shipments } from "@erp/db/schema";
import { markSalesInvoicePaid } from "./sales-payments";

const courierProviderSchema = z.enum(["manual", "fardar", "koombiyo", "dhl"]);

export const shipmentInput = z.object({
  customerId: z.string().uuid(),
  branchId: z.string().uuid().optional(),
  invoiceId: z.string().uuid().optional(),
  courierName: z.string().min(1),
  provider: courierProviderSchema.optional(),
  trackingNumber: z.string().optional(),
  destinationAddress: z.string().max(500).optional(),
  customerMobile: z.string().max(30).optional(),
  codAmount: z.coerce.number().positive().optional(),
});
export type ShipmentInput = z.infer<typeof shipmentInput>;

export async function listShipments(tenantId: string, branchId?: string) {
  return db.query.shipments.findMany({
    where: branchId
      ? and(eq(shipments.tenantId, tenantId), eq(shipments.branchId, branchId))
      : eq(shipments.tenantId, tenantId),
    orderBy: desc(shipments.createdAt),
    with: { customer: true, invoice: true },
  });
}

export async function getShipment(tenantId: string, shipmentId: string) {
  return db.query.shipments.findFirst({
    where: and(eq(shipments.id, shipmentId), eq(shipments.tenantId, tenantId)),
  });
}

export async function createShipment(tenantId: string, input: ShipmentInput) {
  const [shipment] = await db
    .insert(shipments)
    .values({
      tenantId,
      customerId: input.customerId,
      branchId: input.branchId,
      invoiceId: input.invoiceId,
      courierName: input.courierName,
      provider: input.provider ?? "manual",
      trackingNumber: input.trackingNumber,
      destinationAddress: input.destinationAddress,
      customerMobile: input.customerMobile,
      codAmount: input.codAmount?.toString(),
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

/**
 * Reconciles a COD shipment once the courier has handed over the cash:
 * posts a sales payment for the invoice's outstanding balance (method
 * "cod", distinct from "cash" so COD collections show separately in
 * reports) and flags the shipment as collected. Requires the shipment to
 * carry an invoiceId and a codAmount — both set automatically when a POS
 * cash-on-delivery sale creates the shipment.
 */
export async function markShipmentCodCollected(tenantId: string, userId: string, shipmentId: string) {
  const shipment = await db.query.shipments.findFirst({
    where: and(eq(shipments.id, shipmentId), eq(shipments.tenantId, tenantId)),
  });
  if (!shipment) throw new Error("Shipment not found");
  if (!shipment.invoiceId) throw new Error("This shipment isn't linked to an invoice — nothing to reconcile");
  if (!shipment.codAmount) throw new Error("This shipment has no COD amount to collect");
  if (shipment.codCollected) throw new Error("COD already marked as collected for this shipment");

  await markSalesInvoicePaid(tenantId, userId, shipment.invoiceId, {
    paymentDate: new Date().toISOString().slice(0, 10),
    method: "cod",
  });

  const [updated] = await db
    .update(shipments)
    .set({ codCollected: true, status: "delivered", updatedAt: new Date() })
    .where(eq(shipments.id, shipmentId))
    .returning();
  return updated;
}
