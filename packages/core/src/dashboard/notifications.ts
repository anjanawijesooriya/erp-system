import { and, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { notificationDismissals } from "@erp/db/schema";
import { listLowStock } from "../inventory/stock-levels";
import { listReceivablesAging } from "../sales/receivables";

export interface NotificationItem {
  dismissKey: string;
  severity: "warning" | "critical";
  message: string;
  link: string;
}

/**
 * The notification bell's feed — computed live from current state (low
 * stock, overdue receivables) rather than a stored event ledger, so it's
 * always accurate and needs no event-emitting hooks scattered across every
 * module. Dismissing an item just hides that specific key for this user;
 * once the underlying condition is resolved its key stops appearing, and a
 * new occurrence (e.g. the next invoice that goes overdue) gets its own key.
 */
export async function getNotificationFeed(tenantId: string, userId: string): Promise<NotificationItem[]> {
  const [lowStock, receivables, dismissed] = await Promise.all([
    listLowStock(tenantId),
    listReceivablesAging(tenantId),
    db.query.notificationDismissals.findMany({ where: and(eq(notificationDismissals.tenantId, tenantId), eq(notificationDismissals.userId, userId)) }),
  ]);
  const dismissedKeys = new Set(dismissed.map((d) => d.dismissKey));

  const items: NotificationItem[] = [];

  for (const row of lowStock) {
    const key = `low_stock:${row.warehouseId}:${row.productVariantId}`;
    if (dismissedKeys.has(key)) continue;
    items.push({
      dismissKey: key,
      severity: "warning",
      message: `${row.productName} (${row.sku}) is low on stock at ${row.warehouseName} — ${row.onHand} on hand, reorder at ${row.reorderLevel}`,
      link: "/inventory",
    });
  }

  for (const row of receivables.filter((r) => r.daysPastDue > 0)) {
    const key = `receivable:${row.invoiceId}`;
    if (dismissedKeys.has(key)) continue;
    items.push({
      dismissKey: key,
      severity: row.daysPastDue > 30 ? "critical" : "warning",
      message: `Invoice ${row.docNumber} for ${row.customerName} is ${row.daysPastDue} day(s) overdue (${row.amountDue} due)`,
      link: "/sales/invoices",
    });
  }

  return items;
}

export async function dismissNotification(tenantId: string, userId: string, dismissKey: string) {
  await db
    .insert(notificationDismissals)
    .values({ tenantId, userId, dismissKey })
    .onConflictDoNothing();
}
