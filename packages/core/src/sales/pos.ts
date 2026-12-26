import { db } from "@erp/db";
import { salesInvoices } from "@erp/db/schema";
import { eq } from "drizzle-orm";
import { getOrCreateWalkInCustomer } from "../parties/customers";
import { getVariantItemTypes } from "../catalog/products";
import { insertSalesInvoice } from "./sales-invoices";
import { insertDelivery } from "./deliveries";
import { insertSalesPayment } from "./sales-payments";
import { getOpenRegisterSession, NoOpenRegisterError } from "../pos/cash-register";
import type { PosSaleInput } from "./schemas";

export class PosPaymentMismatchError extends Error {
  constructor(expected: number, got: number) {
    super(`Payments (${got.toFixed(2)}) don't add up to the sale total (${expected.toFixed(2)})`);
    this.name = "PosPaymentMismatchError";
  }
}

/**
 * A POS sale bundles what the B2B flow keeps as three separate documents
 * (invoice, delivery, payment) into one checkout: raise the invoice, ship
 * the goods, and collect full payment, all in one transaction, all marked
 * complete immediately. No customer selected = attributed to the tenant's
 * walk-in customer record (see getOrCreateWalkInCustomer). `payments` is
 * one or more {method, amount} entries — several entries is a split
 * payment (e.g. part cash, part card) — each posted as its own sales
 * payment record so every method is reflected separately in reports.
 */
export async function createPosSale(tenantId: string, userId: string, input: PosSaleInput) {
  const openSession = await getOpenRegisterSession(tenantId, input.branchId);
  if (!openSession) throw new NoOpenRegisterError();

  const customerId = input.customerId ?? (await getOrCreateWalkInCustomer(tenantId)).id;
  const subtotal = input.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
  const totalAmount = Math.max(
    0,
    subtotal * (1 - (input.discountPercent ?? 0) / 100) + (input.extraChargeAmount ?? 0) - (input.tradeInCreditAmount ?? 0),
  );
  const paymentsTotal = input.payments.reduce((sum, p) => sum + p.amount, 0);
  if (Math.abs(paymentsTotal - totalAmount) > 0.01) {
    throw new PosPaymentMismatchError(totalAmount, paymentsTotal);
  }
  const today = new Date().toISOString().slice(0, 10);

  return db.transaction(async (tx) => {
    const invoice = await insertSalesInvoice(tx, tenantId, userId, {
      branchId: input.branchId,
      customerId,
      invoiceDate: today,
      lines: input.lines,
      discountPercent: input.discountPercent,
      extraChargeAmount: input.extraChargeAmount,
      tradeInCreditAmount: input.tradeInCreditAmount,
    });

    const itemTypes = await getVariantItemTypes(
      tenantId,
      input.lines.map((l) => l.productVariantId),
    );
    const stockLines = input.lines.filter((l) => itemTypes.get(l.productVariantId) !== "service");
    if (stockLines.length > 0) {
      await insertDelivery(tx, tenantId, userId, {
        branchId: input.branchId,
        warehouseId: input.warehouseId,
        customerId,
        invoiceId: invoice.id,
        deliveryDate: today,
        lines: stockLines.map((l) => ({ productVariantId: l.productVariantId, quantity: l.quantity })),
      });
    }

    for (const payment of input.payments) {
      await insertSalesPayment(tx, tenantId, userId, {
        branchId: input.branchId,
        customerId,
        paymentDate: today,
        method: payment.method,
        amount: payment.amount,
      });
    }

    const [paidInvoice] = await tx
      .update(salesInvoices)
      .set({ status: "paid" })
      .where(eq(salesInvoices.id, invoice.id))
      .returning();

    return paidInvoice ?? invoice;
  });
}
