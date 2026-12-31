import { and, eq, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { salesReturns, salesReturnLines, salesInvoices, salesInvoiceCredits, salesPaymentAllocations } from "@erp/db/schema";
import { nextDocNumber } from "../doc-numbers";
import { postMovement } from "../inventory/movements";
import { postSalesReturnJournal } from "../accounting/auto-posting";
import type { SalesReturnInput } from "./schemas";

export async function createSalesReturn(tenantId: string, userId: string, input: SalesReturnInput) {
  return db.transaction(async (tx) => {
    const docNumber = await nextDocNumber(tx, { tenantId, branchId: input.branchId }, "sales_return", "SRET");

    const [ret] = await tx
      .insert(salesReturns)
      .values({
        tenantId,
        branchId: input.branchId,
        warehouseId: input.warehouseId,
        customerId: input.customerId,
        invoiceId: input.invoiceId,
        docNumber,
        returnDate: input.returnDate,
        reason: input.reason,
        note: input.note,
        createdByUserId: userId,
      })
      .returning();
    if (!ret) throw new Error("Failed to create sales return");

    let totalCost = 0;
    let totalCreditValue = 0;
    for (const line of input.lines) {
      await tx.insert(salesReturnLines).values({
        returnId: ret.id,
        productVariantId: line.productVariantId,
        qty: line.quantity.toString(),
        unitPrice: line.unitPrice.toString(),
      });

      const movement = await postMovement(tx, {
        tenantId,
        warehouseId: input.warehouseId,
        productVariantId: line.productVariantId,
        movementType: "sales_return",
        direction: "in",
        quantity: line.quantity,
        referenceType: "sales_return",
        referenceId: ret.id,
        note: input.note,
        createdByUserId: userId,
      });
      totalCost += line.quantity * Number(movement!.unitCost);
      totalCreditValue += line.quantity * line.unitPrice;
    }

    await postSalesReturnJournal(
      tx,
      { tenantId, branchId: input.branchId, userId },
      { returnId: ret.id, returnDate: input.returnDate, totalCost, totalCreditValue },
    );

    // Apply the return's credit value against the invoice it was raised
    // against — otherwise the GL's Accounts Receivable total goes down
    // (via postSalesReturnJournal above) but the specific invoice's
    // balance, and Receivables Aging derived from it, would not.
    if (input.invoiceId && totalCreditValue > 0) {
      const invoice = await tx.query.salesInvoices.findFirst({
        where: and(eq(salesInvoices.id, input.invoiceId), sql`${salesInvoices.status} <> 'cancelled'`),
      });
      if (invoice) {
        const [applied] = await tx
          .select({ payments: sql<string>`coalesce(sum(${salesPaymentAllocations.amountApplied}), 0)` })
          .from(salesPaymentAllocations)
          .where(eq(salesPaymentAllocations.invoiceId, invoice.id));
        const [credited] = await tx
          .select({ credits: sql<string>`coalesce(sum(${salesInvoiceCredits.amountApplied}), 0)` })
          .from(salesInvoiceCredits)
          .where(eq(salesInvoiceCredits.invoiceId, invoice.id));
        const due = Number(invoice.totalAmount) - Number(applied?.payments ?? 0) - Number(credited?.credits ?? 0);
        const toApply = Math.min(Math.max(due, 0), totalCreditValue);
        if (toApply > 0.0001) {
          await tx.insert(salesInvoiceCredits).values({
            returnId: ret.id,
            invoiceId: invoice.id,
            amountApplied: toApply.toString(),
          });
          const newBalance = due - toApply;
          const newStatus = newBalance <= 0.0001 ? "paid" : invoice.status === "unpaid" ? "partially_paid" : invoice.status;
          if (newStatus !== invoice.status) {
            await tx.update(salesInvoices).set({ status: newStatus }).where(eq(salesInvoices.id, invoice.id));
          }
        }
      }
    }

    return ret;
  });
}

export async function listSalesReturns(tenantId: string, branchId?: string) {
  return db.query.salesReturns.findMany({
    where: branchId
      ? and(eq(salesReturns.tenantId, tenantId), eq(salesReturns.branchId, branchId))
      : eq(salesReturns.tenantId, tenantId),
    orderBy: (r, { desc }) => [desc(r.createdAt)],
    with: { lines: { with: { productVariant: true } }, customer: true, warehouse: true, invoice: true },
  });
}
