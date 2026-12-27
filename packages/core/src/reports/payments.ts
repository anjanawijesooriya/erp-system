import { listSalesPayments } from "../sales/sales-payments";
import { listSupplierPayments } from "../purchasing/supplier-payments";

export interface PaymentReportRow {
  id: string;
  date: string;
  docNumber: string;
  direction: "received" | "paid";
  party: string;
  method: string;
  amount: number;
}

/**
 * Every payment transaction, in or out, in one feed — AsipBook's Payment
 * Reports: a full audit trail across both customer collections and
 * supplier disbursements, which otherwise live in two separate places
 * (Sales > Payments, Supplier Cash Book).
 */
export async function getPaymentReport(tenantId: string): Promise<PaymentReportRow[]> {
  const [salesPayments, supplierPayments] = await Promise.all([
    listSalesPayments(tenantId),
    listSupplierPayments(tenantId),
  ]);

  const received: PaymentReportRow[] = salesPayments.map((p) => ({
    id: p.id,
    date: p.paymentDate,
    docNumber: p.docNumber,
    direction: "received",
    party: p.customer.name,
    method: p.method,
    amount: Number(p.amount),
  }));

  const paid: PaymentReportRow[] = supplierPayments.map((p) => ({
    id: p.id,
    date: p.paymentDate,
    docNumber: p.docNumber,
    direction: "paid",
    party: p.supplier.name,
    method: p.method,
    amount: Number(p.amount),
  }));

  return [...received, ...paid].sort((a, b) => b.date.localeCompare(a.date));
}
