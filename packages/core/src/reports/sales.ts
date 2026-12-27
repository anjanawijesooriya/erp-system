import { and, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { customers, productVariants, products, salesInvoiceLines, salesInvoices, salesPayments } from "@erp/db/schema";

export interface DateRange {
  from: string;
  to: string;
}

/** Sales totals per calendar day, from invoiced amounts (not delivered — matches "sales" as billed). Pass branchId to scope to one branch, e.g. the header's "working as" branch switcher. */
export async function getSalesByDay(tenantId: string, range: DateRange, branchId?: string) {
  return db
    .select({
      day: salesInvoices.invoiceDate,
      invoiceCount: sql<number>`count(distinct ${salesInvoices.id})`,
      totalSales: sql<string>`coalesce(sum(${salesInvoiceLines.lineTotal}), 0)`,
    })
    .from(salesInvoices)
    .innerJoin(salesInvoiceLines, eq(salesInvoiceLines.invoiceId, salesInvoices.id))
    .where(
      and(
        eq(salesInvoices.tenantId, tenantId),
        gte(salesInvoices.invoiceDate, range.from),
        lte(salesInvoices.invoiceDate, range.to),
        branchId ? eq(salesInvoices.branchId, branchId) : undefined,
      ),
    )
    .groupBy(salesInvoices.invoiceDate)
    .orderBy(salesInvoices.invoiceDate);
}

/** Monthly sales totals for the trailing `months` calendar months (this month inclusive), zero-filled for months with no invoices. */
export async function getMonthlySales(tenantId: string, months = 12, branchId?: string) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  const from = start.toISOString().slice(0, 10);

  const rows = await db
    .select({
      month: sql<string>`to_char(${salesInvoices.invoiceDate}::date, 'YYYY-MM')`,
      invoiceCount: sql<number>`count(distinct ${salesInvoices.id})`,
      totalSales: sql<string>`coalesce(sum(${salesInvoiceLines.lineTotal}), 0)`,
    })
    .from(salesInvoices)
    .innerJoin(salesInvoiceLines, eq(salesInvoiceLines.invoiceId, salesInvoices.id))
    .where(
      and(
        eq(salesInvoices.tenantId, tenantId),
        gte(salesInvoices.invoiceDate, from),
        branchId ? eq(salesInvoices.branchId, branchId) : undefined,
      ),
    )
    .groupBy(sql`to_char(${salesInvoices.invoiceDate}::date, 'YYYY-MM')`);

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
  return db
    .select({
      productVariantId: productVariants.id,
      sku: productVariants.sku,
      productName: products.name,
      qtySold: sql<string>`coalesce(sum(${salesInvoiceLines.qty}), 0)`,
      totalRevenue: sql<string>`coalesce(sum(${salesInvoiceLines.lineTotal}), 0)`,
    })
    .from(salesInvoiceLines)
    .innerJoin(salesInvoices, eq(salesInvoices.id, salesInvoiceLines.invoiceId))
    .innerJoin(productVariants, eq(productVariants.id, salesInvoiceLines.productVariantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      and(
        eq(salesInvoices.tenantId, tenantId),
        gte(salesInvoices.invoiceDate, range.from),
        lte(salesInvoices.invoiceDate, range.to),
        branchId ? eq(salesInvoices.branchId, branchId) : undefined,
      ),
    )
    .groupBy(productVariants.id, productVariants.sku, products.name)
    .orderBy(sql`sum(${salesInvoiceLines.lineTotal}) desc`)
    .limit(limit);
}

/** Every product sold on one calendar day — qty, average rate and revenue, plus how many invoices it appeared on. Unlike getTopProducts, no limit: a single day's item list is short enough to show in full. */
export async function getItemSalesForDay(tenantId: string, date: string) {
  const rows = await db
    .select({
      productVariantId: productVariants.id,
      sku: productVariants.sku,
      productName: products.name,
      invoiceCount: sql<number>`count(distinct ${salesInvoices.id})`,
      qtySold: sql<string>`coalesce(sum(${salesInvoiceLines.qty}), 0)`,
      totalRevenue: sql<string>`coalesce(sum(${salesInvoiceLines.lineTotal}), 0)`,
    })
    .from(salesInvoiceLines)
    .innerJoin(salesInvoices, eq(salesInvoices.id, salesInvoiceLines.invoiceId))
    .innerJoin(productVariants, eq(productVariants.id, salesInvoiceLines.productVariantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(and(eq(salesInvoices.tenantId, tenantId), eq(salesInvoices.invoiceDate, date)))
    .groupBy(productVariants.id, productVariants.sku, products.name)
    .orderBy(sql`sum(${salesInvoiceLines.lineTotal}) desc`);

  return rows.map((r) => ({
    ...r,
    avgRate: Number(r.qtySold) > 0 ? Number(r.totalRevenue) / Number(r.qtySold) : 0,
  }));
}

export async function getTopCustomers(tenantId: string, range: DateRange, limit = 10) {
  return db
    .select({
      customerId: customers.id,
      customerName: customers.name,
      invoiceCount: sql<number>`count(distinct ${salesInvoices.id})`,
      totalRevenue: sql<string>`coalesce(sum(${salesInvoiceLines.lineTotal}), 0)`,
    })
    .from(salesInvoiceLines)
    .innerJoin(salesInvoices, eq(salesInvoices.id, salesInvoiceLines.invoiceId))
    .innerJoin(customers, eq(customers.id, salesInvoices.customerId))
    .where(
      and(
        eq(salesInvoices.tenantId, tenantId),
        gte(salesInvoices.invoiceDate, range.from),
        lte(salesInvoices.invoiceDate, range.to),
      ),
    )
    .groupBy(customers.id, customers.name)
    .orderBy(sql`sum(${salesInvoiceLines.lineTotal}) desc`)
    .limit(limit);
}
