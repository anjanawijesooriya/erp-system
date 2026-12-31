import { and, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { deliveries, deliveryLines, salesInvoiceLines } from "@erp/db/schema";
import { nextDocNumber } from "../doc-numbers";
import { postMovement } from "../inventory/movements";
import { postDeliveryJournal } from "../accounting/auto-posting";
import type { DbTx } from "../tenant-context";
import type { DeliveryInput } from "./schemas";

/**
 * The stock-moving event for a sale, symmetric with GRN on the purchasing
 * side: posts "sales" movements out of the warehouse at whatever the
 * warehouse's current weighted-average cost is (postMovement always costs
 * an "out" movement at the current average, regardless of the invoice's
 * selling price) — this is what later phases' COGS/margin reporting reads.
 */
export async function insertDelivery(tx: DbTx, tenantId: string, userId: string, input: DeliveryInput) {
  const docNumber = await nextDocNumber(tx, { tenantId, branchId: input.branchId }, "delivery", "DO");

  const [delivery] = await tx
    .insert(deliveries)
    .values({
      tenantId,
      branchId: input.branchId,
      warehouseId: input.warehouseId,
      customerId: input.customerId,
      invoiceId: input.invoiceId,
      docNumber,
      deliveryDate: input.deliveryDate,
      note: input.note,
      createdByUserId: userId,
    })
    .returning();
  if (!delivery) throw new Error("Failed to create delivery");

  // A delivery against a specific invoice can never ship more than what was
  // actually billed on it, net of anything already delivered against it.
  if (input.invoiceId) {
    const invoiceLines = await tx.query.salesInvoiceLines.findMany({
      where: eq(salesInvoiceLines.invoiceId, input.invoiceId),
    });
    const billedByVariant = new Map<string, number>();
    for (const l of invoiceLines) {
      billedByVariant.set(l.productVariantId, (billedByVariant.get(l.productVariantId) ?? 0) + Number(l.qty));
    }

    const priorDeliveryLines = await tx
      .select({ productVariantId: deliveryLines.productVariantId, qty: deliveryLines.qty })
      .from(deliveryLines)
      .innerJoin(deliveries, eq(deliveries.id, deliveryLines.deliveryId))
      .where(eq(deliveries.invoiceId, input.invoiceId));
    const alreadyDeliveredByVariant = new Map<string, number>();
    for (const l of priorDeliveryLines) {
      alreadyDeliveredByVariant.set(l.productVariantId, (alreadyDeliveredByVariant.get(l.productVariantId) ?? 0) + Number(l.qty));
    }

    for (const line of input.lines) {
      const billed = billedByVariant.get(line.productVariantId) ?? 0;
      const alreadyDelivered = alreadyDeliveredByVariant.get(line.productVariantId) ?? 0;
      const remaining = billed - alreadyDelivered;
      if (line.quantity > remaining + 0.0001) {
        throw new Error(
          `Cannot deliver ${line.quantity} of this item — only ${Math.max(remaining, 0)} remain undelivered on this invoice.`,
        );
      }
    }
  }

  let totalCost = 0;
  for (const line of input.lines) {
    await tx.insert(deliveryLines).values({
      deliveryId: delivery.id,
      productVariantId: line.productVariantId,
      qty: line.quantity.toString(),
      batchNumber: line.batchNumber,
    });

    const movement = await postMovement(tx, {
      tenantId,
      warehouseId: input.warehouseId,
      productVariantId: line.productVariantId,
      movementType: "sales",
      direction: "out",
      quantity: line.quantity,
      batchNumber: line.batchNumber,
      referenceType: "delivery",
      referenceId: delivery.id,
      createdByUserId: userId,
    });
    totalCost += line.quantity * Number(movement!.unitCost);
  }

  await postDeliveryJournal(
    tx,
    { tenantId, branchId: input.branchId, userId },
    { deliveryId: delivery.id, deliveryDate: input.deliveryDate, totalCost },
  );

  return delivery;
}

export async function createDelivery(tenantId: string, userId: string, input: DeliveryInput) {
  return db.transaction((tx) => insertDelivery(tx, tenantId, userId, input));
}

export async function listDeliveries(tenantId: string, branchId?: string) {
  return db.query.deliveries.findMany({
    where: branchId
      ? and(eq(deliveries.tenantId, tenantId), eq(deliveries.branchId, branchId))
      : eq(deliveries.tenantId, tenantId),
    orderBy: (d, { desc }) => [desc(d.createdAt)],
    with: { lines: { with: { productVariant: true } }, customer: true, warehouse: true, invoice: true },
  });
}

export async function getDelivery(tenantId: string, deliveryId: string) {
  return db.query.deliveries.findFirst({
    where: and(eq(deliveries.id, deliveryId), eq(deliveries.tenantId, tenantId)),
    with: { lines: { with: { productVariant: { with: { product: true } } } }, customer: true, warehouse: true, invoice: true },
  });
}

/** Tracking-only — the stock movement already posted at creation, so this never touches inventory or the ledger. */
export async function setDeliveryStatus(tenantId: string, deliveryId: string, status: "dispatched" | "delivered" | "returned") {
  const [row] = await db
    .update(deliveries)
    .set({ status })
    .where(and(eq(deliveries.id, deliveryId), eq(deliveries.tenantId, tenantId)))
    .returning();
  if (!row) throw new Error("Delivery not found");
  return row;
}
