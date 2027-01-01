import { and, eq, sql } from "drizzle-orm";
import { db } from "@erp/db";
import {
  purchaseReturns,
  purchaseReturnLines,
  goodsReceiptNoteLines,
  supplierInvoices,
  supplierInvoiceCredits,
  supplierPaymentAllocations,
} from "@erp/db/schema";
import { nextDocNumber } from "../doc-numbers";
import { postMovement } from "../inventory/movements";
import { postPurchaseReturnJournal } from "../accounting/auto-posting";
import type { PurchaseReturnInput } from "./schemas";

export async function createPurchaseReturn(tenantId: string, userId: string, input: PurchaseReturnInput) {
  return db.transaction(async (tx) => {
    const docNumber = await nextDocNumber(
      tx,
      { tenantId, branchId: input.branchId },
      "purchase_return",
      "PRET",
    );

    const [ret] = await tx
      .insert(purchaseReturns)
      .values({
        tenantId,
        branchId: input.branchId,
        warehouseId: input.warehouseId,
        supplierId: input.supplierId,
        grnId: input.grnId,
        docNumber,
        returnDate: input.returnDate,
        reason: input.reason,
        note: input.note,
        createdByUserId: userId,
      })
      .returning();
    if (!ret) throw new Error("Failed to create purchase return");

    // A return against a specific GRN can never exceed what was actually
    // received on it, net of anything already returned against it —
    // otherwise stock (and the supplier credit) could be overstated beyond
    // what was ever received.
    if (input.grnId) {
      const grnLines = await tx.query.goodsReceiptNoteLines.findMany({
        where: eq(goodsReceiptNoteLines.grnId, input.grnId),
      });
      const receivedByVariant = new Map<string, number>();
      for (const l of grnLines) {
        receivedByVariant.set(l.productVariantId, (receivedByVariant.get(l.productVariantId) ?? 0) + Number(l.receivedQty));
      }

      const priorReturnLines = await tx
        .select({ productVariantId: purchaseReturnLines.productVariantId, qty: purchaseReturnLines.qty })
        .from(purchaseReturnLines)
        .innerJoin(purchaseReturns, eq(purchaseReturns.id, purchaseReturnLines.returnId))
        .where(eq(purchaseReturns.grnId, input.grnId));
      const alreadyReturnedByVariant = new Map<string, number>();
      for (const l of priorReturnLines) {
        alreadyReturnedByVariant.set(l.productVariantId, (alreadyReturnedByVariant.get(l.productVariantId) ?? 0) + Number(l.qty));
      }

      for (const line of input.lines) {
        const received = receivedByVariant.get(line.productVariantId) ?? 0;
        const alreadyReturned = alreadyReturnedByVariant.get(line.productVariantId) ?? 0;
        const remaining = received - alreadyReturned;
        if (line.quantity > remaining + 0.0001) {
          throw new Error(
            `Cannot return ${line.quantity} of this item — only ${Math.max(remaining, 0)} remain returnable on this GRN.`,
          );
        }
      }
    }

    let totalCost = 0;
    for (const line of input.lines) {
      await tx.insert(purchaseReturnLines).values({
        returnId: ret.id,
        productVariantId: line.productVariantId,
        qty: line.quantity.toString(),
        unitCost: line.unitCost.toString(),
      });

      const movement = await postMovement(tx, {
        tenantId,
        warehouseId: input.warehouseId,
        productVariantId: line.productVariantId,
        movementType: "purchase_return",
        direction: "out",
        quantity: line.quantity,
        referenceType: "purchase_return",
        referenceId: ret.id,
        note: input.note,
        createdByUserId: userId,
      });
      // The journal uses the warehouse's actual average cost at the time of
      // the return (what postMovement recorded), not the line's unitCost
      // input field — that field only exists to prefill the UI.
      totalCost += line.quantity * Number(movement!.unitCost);
    }

    await postPurchaseReturnJournal(
      tx,
      { tenantId, branchId: input.branchId, userId },
      { returnId: ret.id, returnDate: input.returnDate, totalCost },
    );

    // A GRN is billed by at most one invoice (see listUninvoicedGrns), so if
    // this return is against a GRN that's already been invoiced, apply its
    // cost as a credit against that invoice — otherwise the invoice's
    // balance (and Payables Aging / the supplier's "currently payable"
    // figure, both derived from it) would keep showing the pre-return
    // amount even though the GL's Accounts Payable total has already gone
    // down via postPurchaseReturnJournal above.
    if (input.grnId && totalCost > 0) {
      const invoice = await tx.query.supplierInvoices.findFirst({
        where: and(eq(supplierInvoices.grnId, input.grnId), sql`${supplierInvoices.status} <> 'cancelled'`),
      });
      if (invoice) {
        const [applied] = await tx
          .select({
            payments: sql<string>`coalesce(sum(${supplierPaymentAllocations.amountApplied}), 0)`,
          })
          .from(supplierPaymentAllocations)
          .where(eq(supplierPaymentAllocations.invoiceId, invoice.id));
        const [credited] = await tx
          .select({
            credits: sql<string>`coalesce(sum(${supplierInvoiceCredits.amountApplied}), 0)`,
          })
          .from(supplierInvoiceCredits)
          .where(eq(supplierInvoiceCredits.invoiceId, invoice.id));
        const due = Number(invoice.totalAmount) - Number(applied?.payments ?? 0) - Number(credited?.credits ?? 0);
        const toApply = Math.min(Math.max(due, 0), totalCost);
        if (toApply > 0.0001) {
          await tx.insert(supplierInvoiceCredits).values({
            returnId: ret.id,
            invoiceId: invoice.id,
            amountApplied: toApply.toString(),
          });
          const newBalance = due - toApply;
          const newStatus = newBalance <= 0.0001 ? "paid" : invoice.status === "unpaid" ? "partially_paid" : invoice.status;
          if (newStatus !== invoice.status) {
            await tx.update(supplierInvoices).set({ status: newStatus }).where(eq(supplierInvoices.id, invoice.id));
          }
        }
      }
    }

    return ret;
  });
}

export async function listPurchaseReturns(tenantId: string, branchId?: string) {
  return db.query.purchaseReturns.findMany({
    where: branchId
      ? and(eq(purchaseReturns.tenantId, tenantId), eq(purchaseReturns.branchId, branchId))
      : eq(purchaseReturns.tenantId, tenantId),
    orderBy: (r, { desc }) => [desc(r.createdAt)],
    with: { lines: { with: { productVariant: { with: { product: true } } } }, supplier: true, warehouse: true, grn: true },
  });
}
