import { and, eq, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { salesOrders, salesOrderLines, salesInvoices, salesInvoiceLines, quotations } from "@erp/db/schema";
import { nextDocNumber } from "../doc-numbers";
import { createSalesInvoice } from "./sales-invoices";
import type { DbTx } from "../tenant-context";
import type { SalesOrderInput } from "./schemas";

export async function createSalesOrder(tenantId: string, userId: string, input: SalesOrderInput) {
  return db.transaction(async (tx) => {
    const docNumber = await nextDocNumber(tx, { tenantId, branchId: input.branchId }, "sales_order", "SO");

    const [order] = await tx
      .insert(salesOrders)
      .values({
        tenantId,
        branchId: input.branchId,
        customerId: input.customerId,
        quotationId: input.quotationId,
        docNumber,
        orderDate: input.orderDate,
        note: input.note,
        discountPercent: (input.discountPercent ?? 0).toString(),
        extraChargeAmount: (input.extraChargeAmount ?? 0).toString(),
        createdByUserId: userId,
      })
      .returning();
    if (!order) throw new Error("Failed to create sales order");

    for (const line of input.lines) {
      await tx.insert(salesOrderLines).values({
        salesOrderId: order.id,
        productVariantId: line.productVariantId,
        qty: line.quantity.toString(),
        unitPrice: line.unitPrice.toString(),
      });
    }

    // Converted to an order — the quote has done its job, same as cancelQuotation
    // blocking cancellation once an order exists from it.
    if (input.quotationId) {
      await tx
        .update(quotations)
        .set({ status: "closed" })
        .where(and(eq(quotations.id, input.quotationId), eq(quotations.tenantId, tenantId), eq(quotations.status, "open")));
    }

    return order;
  });
}

export async function getSalesOrder(tenantId: string, salesOrderId: string) {
  return db.query.salesOrders.findFirst({
    where: and(eq(salesOrders.id, salesOrderId), eq(salesOrders.tenantId, tenantId)),
  });
}

export async function listSalesOrders(tenantId: string, branchId?: string) {
  return db.query.salesOrders.findMany({
    where: branchId
      ? and(eq(salesOrders.tenantId, tenantId), eq(salesOrders.branchId, branchId))
      : eq(salesOrders.tenantId, tenantId),
    orderBy: (o, { desc }) => [desc(o.createdAt)],
    with: { lines: { with: { productVariant: true } }, customer: true },
  });
}

/**
 * Cancels a sales order. Only allowed while it's still "open" and no sales
 * invoice has been billed from it yet — once one exists, cancelling the
 * order underneath it would leave that invoice's `salesOrderId` dangling.
 */
export async function cancelSalesOrder(tenantId: string, salesOrderId: string) {
  const existing = await db.query.salesOrders.findFirst({
    where: and(eq(salesOrders.id, salesOrderId), eq(salesOrders.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Sales order not found");
  if (existing.status !== "open") throw new Error("Only an open sales order can be cancelled");

  const [invoice] = await db
    .select({ id: salesInvoices.id })
    .from(salesInvoices)
    .where(eq(salesInvoices.salesOrderId, salesOrderId))
    .limit(1);
  if (invoice) throw new Error("A sales invoice has already been billed from this order");

  const [row] = await db
    .update(salesOrders)
    .set({ status: "cancelled" })
    .where(and(eq(salesOrders.id, salesOrderId), eq(salesOrders.tenantId, tenantId)))
    .returning();
  return row;
}

/**
 * Turns a sales order into a sales invoice, carrying over its
 * branch/customer/lines/discount/extra-charge as-is — ordered prices stand,
 * same as convertQuotationToOrder. Closing the order once fully invoiced is
 * handled by createSalesInvoice -> closeSalesOrderIfFulfilled as normal.
 */
export async function convertSalesOrderToInvoice(tenantId: string, userId: string, salesOrderId: string) {
  const order = await db.query.salesOrders.findFirst({
    where: and(eq(salesOrders.id, salesOrderId), eq(salesOrders.tenantId, tenantId)),
    with: { lines: true },
  });
  if (!order) throw new Error("Sales order not found");
  if (order.status !== "open") throw new Error("Only an open sales order can be converted to an invoice");

  const [existingInvoice] = await db
    .select({ id: salesInvoices.id })
    .from(salesInvoices)
    .where(eq(salesInvoices.salesOrderId, salesOrderId))
    .limit(1);
  if (existingInvoice) throw new Error("An invoice has already been billed from this order");

  return createSalesInvoice(tenantId, userId, {
    branchId: order.branchId,
    customerId: order.customerId,
    salesOrderId: order.id,
    invoiceDate: new Date().toISOString().slice(0, 10),
    note: `From sales order ${order.docNumber}`,
    discountPercent: Number(order.discountPercent),
    extraChargeAmount: Number(order.extraChargeAmount),
    lines: order.lines.map((l) => ({
      productVariantId: l.productVariantId,
      quantity: Number(l.qty),
      unitPrice: Number(l.unitPrice),
    })),
  });
}

/** Marks an order fulfilled once it's been both delivered and invoiced in full — used by auto-fulfillment (e-commerce), not exposed as a manual action yet. */
export async function closeSalesOrder(tenantId: string, salesOrderId: string) {
  const [row] = await db
    .update(salesOrders)
    .set({ status: "closed" })
    .where(and(eq(salesOrders.id, salesOrderId), eq(salesOrders.tenantId, tenantId), eq(salesOrders.status, "open")))
    .returning();
  return row;
}

/**
 * Closes a manually-worked order once every line has been fully invoiced —
 * called after a sales invoice is recorded against it. There's no delivery
 * link back to a sales order in the schema (a delivery only optionally
 * links to an *invoice*), so "fully invoiced" is the signal used here,
 * same as how `cancelSalesOrder` treats "an invoice already exists" as the
 * point of no return. An order can be invoiced across several partial
 * invoices (e.g. backorder a short-supplied line) — this only closes once
 * every line's cumulative invoiced qty meets what was ordered.
 */
export async function closeSalesOrderIfFulfilled(tx: DbTx, tenantId: string, salesOrderId: string) {
  const order = await tx.query.salesOrders.findFirst({
    where: and(eq(salesOrders.id, salesOrderId), eq(salesOrders.tenantId, tenantId)),
    with: { lines: true },
  });
  if (!order || order.status !== "open") return;

  const invoiced = await tx
    .select({
      productVariantId: salesInvoiceLines.productVariantId,
      qty: sql<string>`coalesce(sum(${salesInvoiceLines.qty}), 0)`,
    })
    .from(salesInvoiceLines)
    .innerJoin(salesInvoices, eq(salesInvoices.id, salesInvoiceLines.invoiceId))
    .where(and(eq(salesInvoices.salesOrderId, salesOrderId), sql`${salesInvoices.status} <> 'cancelled'`))
    .groupBy(salesInvoiceLines.productVariantId);
  const invoicedByVariant = new Map(invoiced.map((i) => [i.productVariantId, Number(i.qty)]));

  const fullyInvoiced = order.lines.every(
    (l) => (invoicedByVariant.get(l.productVariantId) ?? 0) >= Number(l.qty) - 0.0001,
  );
  if (!fullyInvoiced) return;

  await tx.update(salesOrders).set({ status: "closed" }).where(eq(salesOrders.id, salesOrderId));
}
