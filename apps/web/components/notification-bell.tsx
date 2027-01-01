import { getNotificationFeed } from "@erp/core/dashboard";
import { requireSession } from "@/lib/session";
import { NotificationBellClient } from "./notification-bell-client";

export async function NotificationBell() {
  const { tenantId, userId } = await requireSession();
  const items = await getNotificationFeed(tenantId, userId);
  return <NotificationBellClient items={items} />;
}
