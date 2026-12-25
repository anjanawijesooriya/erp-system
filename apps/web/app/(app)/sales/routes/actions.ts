"use server";

import { revalidatePath } from "next/cache";
import { createDeliveryRoute, deliveryRouteInput, setDeliveryRouteActive } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createDeliveryRouteAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "route_distribution");
  await assertCan(userId, PERMISSIONS.DELIVERY_ROUTE_MANAGE);

  const parsed = deliveryRouteInput.safeParse({
    name: formData.get("name"),
    driverName: formData.get("driverName") || undefined,
    area: formData.get("area") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createDeliveryRoute(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create route" };
  }

  revalidatePath("/sales/routes");
  return {};
}

export async function setDeliveryRouteActiveAction(routeId: string, active: boolean): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "route_distribution");
  await assertCan(userId, PERMISSIONS.DELIVERY_ROUTE_MANAGE);

  try {
    await setDeliveryRouteActive(tenantId, routeId, active);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update route" };
  }

  revalidatePath("/sales/routes");
  return {};
}
