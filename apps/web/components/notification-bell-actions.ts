"use server";

import { revalidatePath } from "next/cache";
import { dismissNotification } from "@erp/core/dashboard";
import { requireSession } from "@/lib/session";

export async function dismissNotificationAction(dismissKey: string) {
  const { tenantId, userId } = await requireSession();
  await dismissNotification(tenantId, userId, dismissKey);
  revalidatePath("/", "layout");
}
