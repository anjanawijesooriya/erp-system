import { and, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { customers, salesInvoices, salesInvoiceLines, salesOrderLines, deliveries, costingProjects } from "@erp/db/schema";
import { nextDocNumber } from "../doc-numbers";
import { postSalesInvoiceJournal, postSalesInvoiceVoidJournal } from "../accounting/auto-posting";
import { closeSalesOrderIfFulfilled } from "./sales-orders";
import type { DbTx } from "../tenant-context";
import type { SalesInvoiceInput } from "./schemas";

/**
 * Shared by the standalone invoice flow and POS (which calls this inside
 * its own transaction via `tx`, then marks the invoice paid immediately).
 */
export async function insertSalesInvoice(
  tx: DbTx,
  tenantId: string,
  userId: string,
  input: SalesInvoiceInput,
) {
  const docNumber = await nextDocNumber(tx, { tenantId, branchId: input.branchId }, "sales_invoice", "INV");

  const customer = await tx.query.customers.findFirst({ where: eq(customers.id, input.customerId) });
  if (!customer) throw new Error("Customer not found");

  if (input.projectId) {
    const project = await tx.query.costingProjects.findFirst({
      where: and(eq(costingProjects.id, input.projectId), eq(costingProjects.tenantId, tenantId)),
    });
    if (!project) throw new Error("Project not found");
  }

  const invoiceDate = new Date(input.invoiceDate);
  const dueDate = new Date(invoiceDate);
  dueDate.setDate(dueDate.getDate() + customer.creditTermDays);

  const subtotal = input.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
  const discountFactor = 1 - (input.discountPercent ?? 0) / 100;
  const totalAmount = Math.max(0, subtotal * discountFactor + (input.extraChargeAmount ?? 0) - (input.tradeInCreditAmount ?? 0));

  const [invoice] = await tx
    .insert(salesInvoices)
    .values({
      tenantId,
      branchId: input.branchId,
      warehouseId: input.warehouseId,
      customerId: input.customerId,
      salesOrderId: input.salesOrderId,
      projectId: input.projectId,
      docNumber,
      invoiceDate: input.invoiceDate,
      dueDate: dueDate.toISOString().slice(0, 10),
      totalAmount: totalAmount.toString(),
      createdByUserId: userId,
    })
    .returning();
  if (!invoice) throw new Error("Failed to create sales invoice");

  // An invoice against a specific sales order can never bill more than what
  // was actually ordered, net of anything already invoiced against it.
  if (input.salesOrderId) {
    const orderLines = await tx.query.salesOrderLines.findMany({
      where: eq(salesOrderLines.salesOrderId, input.salesOrderId),
    });
    const orderedByVariant = new Map<string, number>();
    for (const l of orderLines) {
      orderedByVariant.set(l.productVariantId, (orderedByVariant.get(l.productVariantId) ?? 0) + Number(l.qty));
    }

    const priorInvoiceLines = await tx
      .select({ productVariantId: salesInvoiceLines.productVariantId, qty: salesInvoiceLines.qty })
      .from(salesInvoiceLines)
      .innerJoin(salesInvoices, eq(salesInvoices.id, salesInvoiceLines.invoiceId))
      .where(eq(salesInvoices.salesOrderId, input.salesOrderId));
    const alreadyInvoicedByVariant = new Map<string, number>();
    for (const l of priorInvoiceLines) {
      alreadyInvoicedByVariant.set(l.productVariantId, (alreadyInvoicedByVariant.get(l.productVariantId) ?? 0) + Number(l.qty));
    }

    for (const line of input.lines) {
      const ordered = orderedByVariant.get(line.productVariantId) ?? 0;
      const alreadyInvoiced = alreadyInvoicedByVariant.get(line.productVariantId) ?? 0;
      const remaining = ordered - alreadyInvoiced;
      if (line.quantity > remaining + 0.0001) {
        throw new Error(
          `Cannot invoice ${line.quantity} of this item — only ${Math.max(remaining, 0)} remain unbilled on this sales order.`,
        );
      }
    }
  }

  for (const line of input.lines) {
    await tx.insert(salesInvoiceLines).values({
      invoiceId: invoice.id,
      productVariantId: line.productVariantId,
      qty: line.quantity.toString(),
      unitPrice: line.unitPrice.toString(),
      lineTotal: (line.quantity * line.unitPrice * discountFactor).toString(),
    });
  }

  await postSalesInvoiceJournal(
    tx,
    { tenantId, branchId: input.branchId, userId },
    { invoiceId: invoice.id, invoiceDate: input.invoiceDate, totalAmount },
  );

  if (input.salesOrderId) {
    await closeSalesOrderIfFulfilled(tx, tenantId, input.salesOrderId);
  }

  return invoice;
}

export async function createSalesInvoice(tenantId: string, userId: string, input: SalesInvoiceInput) {
  return db.transaction((tx) => insertSalesInvoice(tx, tenantId, userId, input));
}

export async function listSalesInvoices(tenantId: string, branchId?: string) {
  return db.query.salesInvoices.findMany({
    where: branchId
      ? and(eq(salesInvoices.tenantId, tenantId), eq(salesInvoices.branchId, branchId))
      : eq(salesInvoices.tenantId, tenantId),
    orderBy: (i, { desc }) => [desc(i.createdAt)],
    with: { lines: true, customer: true, allocations: true, credits: true, warehouse: true },
  });
}

/** Looks up an invoice by its printed document number, for the POS-integrated return flow (customer hands over a receipt, not an id). */
export async function findSalesInvoiceByDocNumber(tenantId: string, docNumber: string) {
  return db.query.salesInvoices.findFirst({
    where: and(eq(salesInvoices.tenantId, tenantId), eq(salesInvoices.docNumber, docNumber)),
    with: { lines: { with: { productVariant: true } }, customer: true },
  });
}

/**
 * Voids a sales invoice. Only allowed while it's still fully unpaid and no
 * delivery has shipped against it yet — once a delivery exists, the stock
 * has physically left and must be reversed through a sales return instead.
 */
export async function voidSalesInvoice(tenantId: string, userId: string, invoiceId: string) {
  return db.transaction(async (tx) => {
    const invoice = await tx.query.salesInvoices.findFirst({
      where: and(eq(salesInvoices.id, invoiceId), eq(salesInvoices.tenantId, tenantId)),
    });
    if (!invoice) throw new Error("Sales invoice not found");
    if (invoice.status !== "unpaid") throw new Error("Only a fully unpaid invoice can be voided");

    const [delivery] = await tx
      .select({ id: deliveries.id })
      .from(deliveries)
      .where(eq(deliveries.invoiceId, invoiceId))
      .limit(1);
    if (delivery) throw new Error("A delivery has already shipped against this invoice");

    const [row] = await tx
      .update(salesInvoices)
      .set({ status: "cancelled" })
      .where(and(eq(salesInvoices.id, invoiceId), eq(salesInvoices.tenantId, tenantId)))
      .returning();

    await postSalesInvoiceVoidJournal(
      tx,
      { tenantId, branchId: invoice.branchId, userId },
      { invoiceId, voidDate: new Date().toISOString().slice(0, 10), totalAmount: Number(invoice.totalAmount) },
    );

    return row;
  });
}

/** Full detail for the printable invoice view — line items with their product names, customer, and branch. */
export async function getSalesInvoice(tenantId: string, invoiceId: string) {
  return db.query.salesInvoices.findFirst({
    where: (i, { and: andOp, eq: eqOp }) => andOp(eqOp(i.id, invoiceId), eqOp(i.tenantId, tenantId)),
    with: {
      lines: { with: { productVariant: { with: { product: true } } } },
      customer: true,
      branch: true,
      warehouse: true,
    },
  });
}
