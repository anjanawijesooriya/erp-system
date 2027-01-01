import { and, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { quotations, quotationLines, salesOrders } from "@erp/db/schema";
import { nextDocNumber } from "../doc-numbers";
import { createSalesOrder } from "./sales-orders";
import type { QuotationInput } from "./schemas";

export async function createQuotation(tenantId: string, userId: string, input: QuotationInput) {
  return db.transaction(async (tx) => {
    const docNumber = await nextDocNumber(tx, { tenantId, branchId: input.branchId }, "quotation", "QTN");

    const [quotation] = await tx
      .insert(quotations)
      .values({
        tenantId,
        branchId: input.branchId,
        customerId: input.customerId,
        docNumber,
        quoteDate: input.quoteDate,
        validUntil: input.validUntil,
        note: input.note,
        discountPercent: (input.discountPercent ?? 0).toString(),
        extraChargeAmount: (input.extraChargeAmount ?? 0).toString(),
        createdByUserId: userId,
      })
      .returning();
    if (!quotation) throw new Error("Failed to create quotation");

    for (const line of input.lines) {
      await tx.insert(quotationLines).values({
        quotationId: quotation.id,
        productVariantId: line.productVariantId,
        qty: line.quantity.toString(),
        unitPrice: line.unitPrice.toString(),
      });
    }

    return quotation;
  });
}

export async function getQuotation(tenantId: string, quotationId: string) {
  return db.query.quotations.findFirst({
    where: and(eq(quotations.id, quotationId), eq(quotations.tenantId, tenantId)),
  });
}

export async function listQuotations(tenantId: string, branchId?: string) {
  return db.query.quotations.findMany({
    where: branchId
      ? and(eq(quotations.tenantId, tenantId), eq(quotations.branchId, branchId))
      : eq(quotations.tenantId, tenantId),
    orderBy: (q, { desc }) => [desc(q.createdAt)],
    with: { lines: { with: { productVariant: true } }, customer: true },
  });
}

/**
 * Cancels a quotation. Only allowed while it's still "open" and no sales
 * order has been created from it yet — once one exists, cancelling the
 * quotation underneath it would leave that order's `quotationId` dangling.
 */
export async function cancelQuotation(tenantId: string, quotationId: string) {
  const existing = await db.query.quotations.findFirst({
    where: and(eq(quotations.id, quotationId), eq(quotations.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Quotation not found");
  if (existing.status !== "open") throw new Error("Only an open quotation can be cancelled");

  const [order] = await db
    .select({ id: salesOrders.id })
    .from(salesOrders)
    .where(eq(salesOrders.quotationId, quotationId))
    .limit(1);
  if (order) throw new Error("A sales order has already been created from this quotation");

  const [row] = await db
    .update(quotations)
    .set({ status: "cancelled" })
    .where(and(eq(quotations.id, quotationId), eq(quotations.tenantId, tenantId)))
    .returning();
  return row;
}

/**
 * Turns an accepted quotation into a sales order, carrying over its
 * branch/customer/lines as-is (quoted prices stand — adjusting them is a
 * manual edit on the order afterwards, not part of conversion). Closes the
 * quotation as a side effect of `createSalesOrder` itself.
 */
export async function convertQuotationToOrder(tenantId: string, userId: string, quotationId: string) {
  const quotation = await db.query.quotations.findFirst({
    where: and(eq(quotations.id, quotationId), eq(quotations.tenantId, tenantId)),
    with: { lines: true },
  });
  if (!quotation) throw new Error("Quotation not found");
  if (quotation.status !== "open") throw new Error("Only an open quotation can be converted to an order");

  return createSalesOrder(tenantId, userId, {
    branchId: quotation.branchId,
    customerId: quotation.customerId,
    quotationId: quotation.id,
    orderDate: new Date().toISOString().slice(0, 10),
    note: `From quotation ${quotation.docNumber}`,
    discountPercent: Number(quotation.discountPercent),
    extraChargeAmount: Number(quotation.extraChargeAmount),
    lines: quotation.lines.map((l) => ({
      productVariantId: l.productVariantId,
      quantity: Number(l.qty),
      unitPrice: Number(l.unitPrice),
    })),
  });
}
