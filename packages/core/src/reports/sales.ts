import { and, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { customers, productVariants, products, salesInvoiceLines, salesInvoices, salesPaymentAllocations, salesPayments } from "@erp/db/schema";

export interface DateRange {
  from: string;
  to: string;
}

/**
 * Invoices fully collected (status "paid"), one row per invoice with the
 * date its last payment landed — the date the sale actually completed.
 * Used as the basis for every revenue report below, so a credit or COD sale
 * counts on the day it's paid off, not the day it was billed, and an
 * unpaid/partially-paid/cancelled invoice never counts at all.
 */
function completedInvoices(tenantId: string, branchId?: string) {
  return db
    .select({
      invoiceId: salesPaymentAllocations.invoiceId,
      completedDate: sql<string>`max(${salesPayments.paymentDate})`.as("completed_date"),
    })
    .from(salesPaymentAllocations)
    .innerJoin(salesPayments, eq(salesPayments.id, salesPaymentAllocations.paymentId))
    .innerJoin(salesInvoices, eq(salesInvoices.id, salesPaymentAllocations.invoiceId))
    .where(
      and(
        eq(salesInvoices.tenantId, tenantId),
        eq(salesInvoices.status, "paid"),
        branchId ? eq(salesInvoices.branchId, branchId) : undefined,
      ),
    )
    .groupBy(salesPaymentAllocations.invoiceId)
    .as("completed");
}

/** Sales totals per calendar day, from fully-collected invoices, dated by when they were paid off (not billed). Pass branchId to scope to one branch, e.g. the header's "working as" branch switcher. */
export async function getSalesByDay(tenantId: string, range: DateRange, branchId?: string) {
  const completed = completedInvoices(tenantId, branchId);
  return db
    .select({
      day: completed.completedDate,
      invoiceCount: sql<number>`count(distinct ${salesInvoiceLines.invoiceId})`,
      totalSales: sql<string>`coalesce(sum(${salesInvoiceLines.lineTotal}), 0)`,
    })
    .from(completed)
    .innerJoin(salesInvoiceLines, eq(salesInvoiceLines.invoiceId, completed.invoiceId))
    .where(and(gte(completed.completedDate, range.from), lte(completed.completedDate, range.to)))
    .groupBy(completed.completedDate)
    .orderBy(completed.completedDate);
}

/** Monthly sales totals for the trailing `months` calendar months (this month inclusive), zero-filled for months with no collected sales. */
export async function getMonthlySales(tenantId: string, months = 12, branchId?: string) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  const from = start.toISOString().slice(0, 10);

  const completed = completedInvoices(tenantId, branchId);
  const rows = await db
    .select({
      month: sql<string>`to_char(${completed.completedDate}::date, 'YYYY-MM')`,
      invoiceCount: sql<number>`count(distinct ${salesInvoiceLines.invoiceId})`,
      totalSales: sql<string>`coalesce(sum(${salesInvoiceLines.lineTotal}), 0)`,
    })
    .from(completed)
    .innerJoin(salesInvoiceLines, eq(salesInvoiceLines.invoiceId, completed.invoiceId))
    .where(gte(completed.completedDate, from))
    .groupBy(sql`to_char(${completed.completedDate}::date, 'YYYY-MM')`);

  const byMonth = new Map(rows.map((r) => [r.month, r]));
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    const key = d.toISOString().slice(0, 7);
    const row = byMonth.get(key);
    return { month: key, invoiceCount: Number(row?.invoiceCount ?? 0), totalSales: Number(row?.totalSales ?? 0) };
  });
}

/** Daily totals per payment method (cash/card/etc.) over the given range — "collection" meaning cash actually received, not invoiced. */
export async function getDailyCollectionByMethod(tenantId: string, range: DateRange, branchId?: string) {
  const rows = await db
    .select({
      day: salesPayments.paymentDate,
      method: salesPayments.method,
      total: sql<string>`coalesce(sum(${salesPayments.amount}), 0)`,
    })
    .from(salesPayments)
    .where(
      and(
        eq(salesPayments.tenantId, tenantId),
        gte(salesPayments.paymentDate, range.from),
        lte(salesPayments.paymentDate, range.to),
        branchId ? eq(salesPayments.branchId, branchId) : undefined,
      ),
    )
    .groupBy(salesPayments.paymentDate, salesPayments.method)
    .orderBy(salesPayments.paymentDate);

  const byDay = new Map<string, { day: string; cash: number; card: number; other: number }>();
  for (const r of rows) {
    const entry = byDay.get(r.day) ?? { day: r.day, cash: 0, card: 0, other: 0 };
    const amount = Number(r.total);
    if (r.method === "cash") entry.cash += amount;
    else if (r.method === "card") entry.card += amount;
    else entry.other += amount;
    byDay.set(r.day, entry);
  }
  return Array.from(byDay.values()).sort((a, b) => a.day.localeCompare(b.day));
}

export async function getTopProducts(tenantId: string, range: DateRange, limit = 10, branchId?: string) {
  const completed = completedInvoices(tenantId, branchId);
  return db
    .select({
      productVariantId: productVariants.id,
      sku: productVariants.sku,
      productName: products.name,
      qtySold: sql<string>`coalesce(sum(${salesInvoiceLines.qty}), 0)`,
      totalRevenue: sql<string>`coalesce(sum(${salesInvoiceLines.lineTotal}), 0)`,
    })
    .from(salesInvoiceLines)
    .innerJoin(completed, eq(completed.invoiceId, salesInvoiceLines.invoiceId))
    .innerJoin(productVariants, eq(productVariants.id, salesInvoiceLines.productVariantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(and(gte(completed.completedDate, range.from), lte(completed.completedDate, range.to)))
    .groupBy(productVariants.id, productVariants.sku, products.name)
    .orderBy(sql`sum(${salesInvoiceLines.lineTotal}) desc`)
    .limit(limit);
}

/** Every product sold on one calendar day — qty, average rate and revenue, plus how many invoices it appeared on. Unlike getTopProducts, no limit: a single day's item list is short enough to show in full. "Sold" here means collected: an invoice counts on the day it was paid off, not billed. */
export async function getItemSalesForDay(tenantId: string, date: string) {
  const completed = completedInvoices(tenantId);
  const rows = await db
    .select({
      productVariantId: productVariants.id,
      sku: productVariants.sku,
      productName: products.name,
      invoiceCount: sql<number>`count(distinct ${salesInvoiceLines.invoiceId})`,
      qtySold: sql<string>`coalesce(sum(${salesInvoiceLines.qty}), 0)`,
      totalRevenue: sql<string>`coalesce(sum(${salesInvoiceLines.lineTotal}), 0)`,
    })
    .from(salesInvoiceLines)
    .innerJoin(completed, eq(completed.invoiceId, salesInvoiceLines.invoiceId))
    .innerJoin(productVariants, eq(productVariants.id, salesInvoiceLines.productVariantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(eq(completed.completedDate, date))
    .groupBy(productVariants.id, productVariants.sku, products.name)
    .orderBy(sql`sum(${salesInvoiceLines.lineTotal}) desc`);

  return rows.map((r) => ({
    ...r,
    avgRate: Number(r.qtySold) > 0 ? Number(r.totalRevenue) / Number(r.qtySold) : 0,
  }));
}

export async function getTopCustomers(tenantId: string, range: DateRange, limit = 10) {
  const completed = completedInvoices(tenantId);
  return db
    .select({
      customerId: customers.id,
      customerName: customers.name,
      invoiceCount: sql<number>`count(distinct ${salesInvoiceLines.invoiceId})`,
      totalRevenue: sql<string>`coalesce(sum(${salesInvoiceLines.lineTotal}), 0)`,
    })
    .from(salesInvoiceLines)
    .innerJoin(completed, eq(completed.invoiceId, salesInvoiceLines.invoiceId))
    .innerJoin(salesInvoices, eq(salesInvoices.id, salesInvoiceLines.invoiceId))
    .innerJoin(customers, eq(customers.id, salesInvoices.customerId))
    .where(and(gte(completed.completedDate, range.from), lte(completed.completedDate, range.to)))
    .groupBy(customers.id, customers.name)
    .orderBy(sql`sum(${salesInvoiceLines.lineTotal}) desc`)
    .limit(limit);
}
