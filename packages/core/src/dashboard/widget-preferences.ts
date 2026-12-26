import { and, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { dashboardWidgetPreferences } from "@erp/db/schema";
import { DASHBOARD_WIDGET_KEYS, type DashboardWidgetKey } from "./constants";

export interface ResolvedWidgetPreference {
  widgetKey: DashboardWidgetKey;
  visible: boolean;
  sortOrder: number;
}

/** Always returns one entry per registry key, defaulting to visible/registry-order when the user has no override. */
export async function listWidgetPreferences(tenantId: string, userId: string): Promise<ResolvedWidgetPreference[]> {
  const rows = await db.query.dashboardWidgetPreferences.findMany({
    where: and(eq(dashboardWidgetPreferences.tenantId, tenantId), eq(dashboardWidgetPreferences.userId, userId)),
  });
  const byKey = new Map(rows.map((r) => [r.widgetKey, r]));

  return DASHBOARD_WIDGET_KEYS.map((widgetKey, defaultOrder) => {
    const row = byKey.get(widgetKey);
    return {
      widgetKey,
      visible: row?.visible ?? true,
      sortOrder: row?.sortOrder ?? defaultOrder,
    };
  }).sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function setWidgetPreference(
  tenantId: string,
  userId: string,
  widgetKey: DashboardWidgetKey,
  input: { visible?: boolean; sortOrder?: number },
) {
  const existing = await db.query.dashboardWidgetPreferences.findFirst({
    where: and(
      eq(dashboardWidgetPreferences.tenantId, tenantId),
      eq(dashboardWidgetPreferences.userId, userId),
      eq(dashboardWidgetPreferences.widgetKey, widgetKey),
    ),
  });

  if (existing) {
    const [row] = await db
      .update(dashboardWidgetPreferences)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(dashboardWidgetPreferences.id, existing.id))
      .returning();
    return row;
  }

  const defaultOrder = DASHBOARD_WIDGET_KEYS.indexOf(widgetKey);
  const [row] = await db
    .insert(dashboardWidgetPreferences)
    .values({
      tenantId,
      userId,
      widgetKey,
      visible: input.visible ?? true,
      sortOrder: input.sortOrder ?? defaultOrder,
    })
    .returning();
  return row;
}

/** Sets the user's full widget ordering at once (drag-and-drop reorder) — `orderedKeys` is the complete new top-to-bottom order. */
export async function reorderWidgets(tenantId: string, userId: string, orderedKeys: DashboardWidgetKey[]) {
  await Promise.all(orderedKeys.map((widgetKey, sortOrder) => setWidgetPreference(tenantId, userId, widgetKey, { sortOrder })));
}

/** Swaps sortOrder with the adjacent (previous/next) widget in the user's current ordering. */
export async function moveWidget(tenantId: string, userId: string, widgetKey: DashboardWidgetKey, direction: "up" | "down") {
  const ordered = await listWidgetPreferences(tenantId, userId);
  const index = ordered.findIndex((w) => w.widgetKey === widgetKey);
  if (index === -1) return;
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= ordered.length) return;

  const a = ordered[index]!;
  const b = ordered[swapWith]!;
  await Promise.all([
    setWidgetPreference(tenantId, userId, a.widgetKey, { sortOrder: b.sortOrder }),
    setWidgetPreference(tenantId, userId, b.widgetKey, { sortOrder: a.sortOrder }),
  ]);
}
