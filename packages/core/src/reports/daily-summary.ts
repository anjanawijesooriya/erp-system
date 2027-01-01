import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants, roles, userRoles } from "@erp/db/schema";
import { getSalesByDay, getTopProducts } from "./sales";
import { listLowStock } from "../inventory/stock-levels";

export interface DailySummary {
  tenantName: string;
  date: string;
  totalSales: string;
  invoiceCount: number;
  topProduct: string | null;
  lowStockCount: number;
}

export async function computeDailySummary(tenantId: string, date: string): Promise<DailySummary> {
  const tenant = await db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) });
  if (!tenant) throw new Error("Tenant not found");

  const [dayRow] = await getSalesByDay(tenantId, { from: date, to: date });
  const [topProduct] = await getTopProducts(tenantId, { from: date, to: date }, 1);
  const lowStock = await listLowStock(tenantId);

  return {
    tenantName: tenant.name,
    date,
    totalSales: dayRow?.totalSales ?? "0.00",
    invoiceCount: dayRow?.invoiceCount ?? 0,
    topProduct: topProduct ? `${topProduct.productName} (${topProduct.qtySold})` : null,
    lowStockCount: lowStock.length,
  };
}

export function formatSummarySms(summary: DailySummary): string {
  const lines = [
    `${summary.tenantName} — ${summary.date}`,
    `Sales: ${summary.totalSales} (${summary.invoiceCount} invoices)`,
  ];
  if (summary.topProduct) lines.push(`Top: ${summary.topProduct}`);
  if (summary.lowStockCount > 0) lines.push(`Low stock: ${summary.lowStockCount} item(s)`);
  return lines.join(". ");
}

export function formatSummaryEmail(summary: DailySummary): { subject: string; html: string; text: string } {
  const subject = `${summary.tenantName} — daily summary for ${summary.date}`;

  const rows: string[] = [
    `Sales: ${summary.totalSales} (${summary.invoiceCount} invoice${summary.invoiceCount === 1 ? "" : "s"})`,
  ];
  if (summary.topProduct) rows.push(`Top product: ${summary.topProduct}`);
  rows.push(summary.lowStockCount > 0 ? `Low stock: ${summary.lowStockCount} item(s) need restocking` : "Low stock: none");

  const text = [`${summary.tenantName} — ${summary.date}`, "", ...rows].join("\n");
  const html = `
    <div style="font-family: Arial, sans-serif; color: #111; max-width: 480px;">
      <h2 style="margin: 0 0 4px;">${summary.tenantName}</h2>
      <p style="margin: 0 0 16px; color: #666;">${summary.date}</p>
      <ul style="padding-left: 20px; margin: 0;">
        ${rows.map((r) => `<li style="margin-bottom: 6px;">${r}</li>`).join("")}
      </ul>
      <p style="margin-top: 20px; font-size: 11px; color: #999;">Powered by Nexora Technologies</p>
    </div>`;

  return { subject, html, text };
}

/** Tenants with an SMS recipient configured — only these get an SMS summary sent. */
export async function listTenantsWithSmsEnabled() {
  return db.query.tenants.findMany({
    where: and(eq(tenants.isActive, true), isNotNull(tenants.ownerPhone)),
  });
}

/**
 * Active tenants paired with their Owner user's email — the daily summary
 * email goes here by default since every tenant always has one, unlike the
 * SMS phone number which is opt-in.
 */
export async function listTenantsForDailySummary() {
  const activeTenants = await db.query.tenants.findMany({
    where: and(eq(tenants.isActive, true), eq(tenants.dailySummaryEmailEnabled, true)),
  });

  const result: { id: string; name: string; ownerEmail: string | null }[] = [];
  for (const tenant of activeTenants) {
    // An explicit recipient on the tenant always wins over the Owner's own login email.
    if (tenant.dailySummaryEmail) {
      result.push({ id: tenant.id, name: tenant.name, ownerEmail: tenant.dailySummaryEmail });
      continue;
    }

    const ownerRole = await db.query.roles.findFirst({
      where: and(eq(roles.tenantId, tenant.id), eq(roles.name, "Owner")),
    });
    let ownerEmail: string | null = null;
    if (ownerRole) {
      const assignment = await db.query.userRoles.findFirst({
        where: eq(userRoles.roleId, ownerRole.id),
        with: { user: true },
      });
      if (assignment?.user?.isActive) ownerEmail = assignment.user.email;
    }
    result.push({ id: tenant.id, name: tenant.name, ownerEmail });
  }
  return result;
}
