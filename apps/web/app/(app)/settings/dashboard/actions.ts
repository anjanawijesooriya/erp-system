"use server";

import { revalidatePath } from "next/cache";
import { setWidgetPreference, moveWidget, reorderWidgets, DASHBOARD_WIDGET_KEYS } from "@erp/core/dashboard";
import { requireSession } from "@/lib/session";

function assertKey(key: string): asserts key is (typeof DASHBOARD_WIDGET_KEYS)[number] {
  if (!DASHBOARD_WIDGET_KEYS.includes(key as (typeof DASHBOARD_WIDGET_KEYS)[number])) {
    throw new Error("Invalid widget key");
  }
}

export async function setWidgetVisibleAction(widgetKey: string, visible: boolean) {
  const { tenantId, userId } = await requireSession();
  assertKey(widgetKey);
  await setWidgetPreference(tenantId, userId, widgetKey, { visible });
  revalidatePath("/settings/dashboard");
  revalidatePath("/dashboard");
}

export async function moveWidgetAction(widgetKey: string, direction: "up" | "down") {
  const { tenantId, userId } = await requireSession();
  assertKey(widgetKey);
  await moveWidget(tenantId, userId, widgetKey, direction);
  revalidatePath("/settings/dashboard");
  revalidatePath("/dashboard");
}

export async function reorderWidgetsAction(orderedKeys: string[]) {
  const { tenantId, userId } = await requireSession();
  orderedKeys.forEach(assertKey);
  await reorderWidgets(tenantId, userId, orderedKeys as (typeof DASHBOARD_WIDGET_KEYS)[number][]);
  revalidatePath("/settings/dashboard");
  revalidatePath("/dashboard");
}
