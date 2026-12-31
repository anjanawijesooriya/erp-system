import { and, eq, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { suppliers, supplierInvoices, supplierPaymentAllocations, supplierInvoiceCredits } from "@erp/db/schema";
import { agingBucketFor, type AgingBucket } from "../aging";

export interface PayablesAgingRow {
  invoiceId: string;
  docNumber: string;
  supplierId: string;
  supplierName: string;
  dueDate: string;
  totalAmount: string;
  amountDue: string;
  daysPastDue: number;
  bucket: AgingBucket;
}

/** One row per outstanding (unpaid or partially paid) supplier invoice, bucketed by days past due. */
export async function listPayablesAging(tenantId: string, branchId?: string): Promise<PayablesAgingRow[]> {
  const rows = await db
    .select({
      invoiceId: supplierInvoices.id,
      docNumber: supplierInvoices.docNumber,
      supplierId: supplierInvoices.supplierId,
      supplierName: suppliers.name,
      dueDate: supplierInvoices.dueDate,
      totalAmount: supplierInvoices.totalAmount,
      // Separate scalar subqueries rather than two leftJoins — joining both
      // supplierPaymentAllocations and supplierInvoiceCredits at once would
      // fan out into a cross product and double-count sums whenever an
      // invoice has more than one of either.
      applied: sql<string>`coalesce((select sum(${supplierPaymentAllocations.amountApplied}) from ${supplierPaymentAllocations} where ${supplierPaymentAllocations.invoiceId} = ${supplierInvoices.id}), 0)`,
      credited: sql<string>`coalesce((select sum(${supplierInvoiceCredits.amountApplied}) from ${supplierInvoiceCredits} where ${supplierInvoiceCredits.invoiceId} = ${supplierInvoices.id}), 0)`,
    })
    .from(supplierInvoices)
    .innerJoin(suppliers, eq(suppliers.id, supplierInvoices.supplierId))
    .where(
      and(
        eq(supplierInvoices.tenantId, tenantId),
        sql`${supplierInvoices.status} not in ('paid', 'cancelled')`,
        branchId ? eq(supplierInvoices.branchId, branchId) : undefined,
      ),
    );

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return rows
    .map((r) => {
      const amountDue = Number(r.totalAmount) - Number(r.applied) - Number(r.credited);
      const dueDate = new Date(r.dueDate);
      const daysPastDue = Math.floor((today.getTime() - dueDate.getTime()) / 86_400_000);
      return {
        invoiceId: r.invoiceId,
        docNumber: r.docNumber,
        supplierId: r.supplierId,
        supplierName: r.supplierName,
        dueDate: r.dueDate,
        totalAmount: r.totalAmount,
        amountDue: amountDue.toFixed(2),
        daysPastDue,
        bucket: agingBucketFor(daysPastDue),
      };
    })
    .filter((r) => Number(r.amountDue) > 0.0001)
    .sort((a, b) => b.daysPastDue - a.daysPastDue);
}
