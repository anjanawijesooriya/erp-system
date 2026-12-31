import { and, eq, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { salesInvoices, salesPaymentAllocations, salesPayments } from "@erp/db/schema";
import { nextDocNumber } from "../doc-numbers";
import { postSalesPaymentJournal } from "../accounting/auto-posting";
import type { DbTx } from "../tenant-context";
import type { SalesPaymentInput } from "./schemas";

/**
 * Allocates FIFO (oldest due date first) across the customer's outstanding
 * invoices, same approach as createSupplierPayment in the purchasing
 * module. No customer credit-balance concept — an overpayment beyond total
 * outstanding is simply not allocated anywhere.
 *
 * If `targetInvoiceId` is given, that invoice is settled first regardless
 * of due date (mirrors createSupplierPayment's single-target fallback) —
 * required by POS checkout, where a sale's own tender must pay down the
 * invoice it was just collected for, not whichever of the customer's
 * invoices happens to be oldest. Without this, a shared/placeholder
 * customer (e.g. "Walk-in Customer", reused across every anonymous POS
 * sale) would have today's payment silently settle an unrelated older
 * invoice instead.
 */
export async function insertSalesPayment(
  tx: DbTx,
  tenantId: string,
  userId: string,
  input: SalesPaymentInput,
  targetInvoiceId?: string,
) {
  const docNumber = await nextDocNumber(tx, { tenantId, branchId: input.branchId }, "sales_payment", "RCPT");

  const [payment] = await tx
    .insert(salesPayments)
    .values({
      tenantId,
      branchId: input.branchId,
      customerId: input.customerId,
      docNumber,
      paymentDate: input.paymentDate,
      method: input.method,
      amount: input.amount.toString(),
      note: input.note,
      createdByUserId: userId,
    })
    .returning();
  if (!payment) throw new Error("Failed to create payment");

  const outstandingInvoices = await tx
    .select({
      id: salesInvoices.id,
      totalAmount: salesInvoices.totalAmount,
      applied: sql<string>`coalesce(sum(${salesPaymentAllocations.amountApplied}), 0)`,
    })
    .from(salesInvoices)
    .leftJoin(salesPaymentAllocations, eq(salesPaymentAllocations.invoiceId, salesInvoices.id))
    .where(
      and(
        eq(salesInvoices.tenantId, tenantId),
        eq(salesInvoices.customerId, input.customerId),
        eq(salesInvoices.branchId, input.branchId),
        sql`${salesInvoices.status} <> 'cancelled'`,
      ),
    )
    .groupBy(salesInvoices.id, salesInvoices.totalAmount, salesInvoices.dueDate)
    .orderBy(salesInvoices.dueDate);

  const orderedInvoices = targetInvoiceId
    ? [
        ...outstandingInvoices.filter((inv) => inv.id === targetInvoiceId),
        ...outstandingInvoices.filter((inv) => inv.id !== targetInvoiceId),
      ]
    : outstandingInvoices;

  let remaining = input.amount;

  for (const inv of orderedInvoices) {
    if (remaining <= 0.0001) break;
    const due = Number(inv.totalAmount) - Number(inv.applied);
    if (due <= 0.0001) continue;

    const toApply = Math.min(due, remaining);
    await tx.insert(salesPaymentAllocations).values({
      paymentId: payment.id,
      invoiceId: inv.id,
      amountApplied: toApply.toString(),
    });
    remaining -= toApply;

    const newApplied = Number(inv.applied) + toApply;
    const newStatus = newApplied >= Number(inv.totalAmount) - 0.0001 ? "paid" : "partially_paid";
    await tx.update(salesInvoices).set({ status: newStatus }).where(eq(salesInvoices.id, inv.id));
  }

  const appliedTotal = input.amount - remaining;
  await postSalesPaymentJournal(
    tx,
    { tenantId, branchId: input.branchId, userId },
    { paymentId: payment.id, paymentDate: input.paymentDate, amount: appliedTotal, method: input.method },
  );

  return payment;
}

export async function createSalesPayment(tenantId: string, userId: string, input: SalesPaymentInput) {
  return db.transaction((tx) => insertSalesPayment(tx, tenantId, userId, input));
}

/**
 * Records a receipt against one specific invoice, for the full outstanding
 * balance — unlike `createSalesPayment`, which allocates FIFO across a
 * customer's whole outstanding balance. Needed because online orders all
 * share the one "Online Store Customers" placeholder: a staff member
 * confirming "this particular order got paid" (e.g. after checking a
 * payment gateway or collecting cash on delivery) must hit that one
 * invoice, not whichever of the customer's invoices happens to be oldest.
 */
export async function markSalesInvoicePaid(
  tenantId: string,
  userId: string,
  invoiceId: string,
  input: { paymentDate: string; method: "cash" | "bank" | "cheque" | "cod" },
) {
  return db.transaction(async (tx) => {
    const invoice = await tx.query.salesInvoices.findFirst({
      where: and(eq(salesInvoices.id, invoiceId), eq(salesInvoices.tenantId, tenantId)),
    });
    if (!invoice) throw new Error("Invoice not found");
    if (invoice.status === "cancelled") throw new Error("Can't mark a cancelled invoice as paid");

    const [appliedRow] = await tx
      .select({ applied: sql<string>`coalesce(sum(${salesPaymentAllocations.amountApplied}), 0)` })
      .from(salesPaymentAllocations)
      .where(eq(salesPaymentAllocations.invoiceId, invoiceId));
    const outstanding = Number(invoice.totalAmount) - Number(appliedRow?.applied ?? 0);
    if (outstanding <= 0.0001) throw new Error("This invoice is already fully paid");

    const docNumber = await nextDocNumber(tx, { tenantId, branchId: invoice.branchId }, "sales_payment", "RCPT");
    const [payment] = await tx
      .insert(salesPayments)
      .values({
        tenantId,
        branchId: invoice.branchId,
        customerId: invoice.customerId,
        docNumber,
        paymentDate: input.paymentDate,
        method: input.method,
        amount: outstanding.toString(),
        note: `Marked paid against invoice ${invoice.docNumber}`,
        createdByUserId: userId,
      })
      .returning();
    if (!payment) throw new Error("Failed to create payment");

    await tx.insert(salesPaymentAllocations).values({
      paymentId: payment.id,
      invoiceId: invoice.id,
      amountApplied: outstanding.toString(),
    });
    await tx.update(salesInvoices).set({ status: "paid" }).where(eq(salesInvoices.id, invoice.id));

    await postSalesPaymentJournal(
      tx,
      { tenantId, branchId: invoice.branchId, userId },
      { paymentId: payment.id, paymentDate: input.paymentDate, amount: outstanding, method: input.method },
    );

    return payment;
  });
}

export async function listSalesPayments(tenantId: string, branchId?: string) {
  return db.query.salesPayments.findMany({
    where: branchId
      ? and(eq(salesPayments.tenantId, tenantId), eq(salesPayments.branchId, branchId))
      : eq(salesPayments.tenantId, tenantId),
    orderBy: (p, { desc }) => [desc(p.createdAt)],
    with: { allocations: { with: { invoice: true } }, customer: true },
  });
}
