import { listSalesInvoices } from "@erp/core/sales";
import { listSalesPayments } from "@erp/core/sales";
import { listSupplierPayments } from "@erp/core/purchasing";
import { listExpenses } from "@erp/core/accounting";

export type ReportSourceKey = "sales_invoices" | "sales_payments" | "supplier_payments" | "expenses";

export interface BuilderColumn {
  key: string;
  header: string;
  value: (row: any) => string | number;
  /** The field this column's value reads, used to filter rows by the from/to date range. */
  date?: (row: any) => string;
}

export interface ReportSourceDef {
  label: string;
  fetch: (tenantId: string) => Promise<any[]>;
  dateOf: (row: any) => string;
  columns: BuilderColumn[];
}

export const REPORT_SOURCES: Record<ReportSourceKey, ReportSourceDef> = {
  sales_invoices: {
    label: "Sales Invoices",
    fetch: listSalesInvoices,
    dateOf: (r) => r.invoiceDate,
    columns: [
      { key: "date", header: "Invoice date", value: (r) => r.invoiceDate },
      { key: "doc", header: "Doc #", value: (r) => r.docNumber },
      { key: "customer", header: "Customer", value: (r) => r.customer.name },
      { key: "status", header: "Status", value: (r) => r.status },
      { key: "total", header: "Total", value: (r) => Number(r.totalAmount) },
    ],
  },
  sales_payments: {
    label: "Sales Payments",
    fetch: listSalesPayments,
    dateOf: (r) => r.paymentDate,
    columns: [
      { key: "date", header: "Date", value: (r) => r.paymentDate },
      { key: "doc", header: "Doc #", value: (r) => r.docNumber },
      { key: "customer", header: "Customer", value: (r) => r.customer.name },
      { key: "method", header: "Method", value: (r) => r.method },
      { key: "amount", header: "Amount", value: (r) => Number(r.amount) },
    ],
  },
  supplier_payments: {
    label: "Supplier Payments",
    fetch: listSupplierPayments,
    dateOf: (r) => r.paymentDate,
    columns: [
      { key: "date", header: "Date", value: (r) => r.paymentDate },
      { key: "doc", header: "Doc #", value: (r) => r.docNumber },
      { key: "supplier", header: "Supplier", value: (r) => r.supplier.name },
      { key: "method", header: "Method", value: (r) => r.method },
      { key: "amount", header: "Amount", value: (r) => Number(r.amount) },
    ],
  },
  expenses: {
    label: "Expenses",
    fetch: listExpenses,
    dateOf: (r) => r.entryDate,
    columns: [
      { key: "date", header: "Date", value: (r) => r.entryDate },
      { key: "memo", header: "Memo", value: (r) => r.memo ?? "" },
      { key: "account", header: "Account", value: (r) => r.lines.find((l: any) => l.account.type === "expense")?.account.name ?? "" },
      { key: "amount", header: "Amount", value: (r) => r.lines.reduce((sum: number, l: any) => sum + Number(l.debit), 0) },
    ],
  },
};

export function filterByDateRange<T>(rows: T[], dateOf: (row: T) => string, from: string, to: string): T[] {
  return rows.filter((r) => {
    const d = dateOf(r);
    return d >= from && d <= to;
  });
}
