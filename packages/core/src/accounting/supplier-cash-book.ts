import { listSupplierPayments } from "../purchasing/supplier-payments";
import { listSuppliers } from "../parties/suppliers";

export interface SupplierCashBookEntry {
  paymentId: string;
  docNumber: string;
  paymentDate: string;
  method: string;
  supplierId: string;
  supplierName: string;
  amount: number;
  runningTotal: number;
}

/**
 * Every cash/bank payment made to suppliers, oldest first, with a running
 * total — AsipBook's "Supplier Cash Book" (paywalled there, so built here
 * from first principles rather than copied pixel-for-pixel): the answer to
 * "how much have we paid out, and to whom" that the Payables Aging report
 * (what's still owed) doesn't give you. Optionally scoped to one supplier.
 */
export async function getSupplierCashBook(tenantId: string, supplierId?: string, branchId?: string): Promise<SupplierCashBookEntry[]> {
  const payments = await listSupplierPayments(tenantId, branchId);
  const filtered = (supplierId ? payments.filter((p) => p.supplierId === supplierId) : payments)
    .slice()
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate) || a.createdAt.getTime() - b.createdAt.getTime());

  let runningTotal = 0;
  return filtered.map((p) => {
    runningTotal += Number(p.amount);
    return {
      paymentId: p.id,
      docNumber: p.docNumber,
      paymentDate: p.paymentDate,
      method: p.method,
      supplierId: p.supplierId,
      supplierName: p.supplier.name,
      amount: Number(p.amount),
      runningTotal,
    };
  });
}

export async function listCashBookSuppliers(tenantId: string) {
  return listSuppliers(tenantId);
}
