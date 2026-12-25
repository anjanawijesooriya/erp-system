import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { deliveryRoutes } from "@erp/db/schema";

export const deliveryRouteInput = z.object({
  name: z.string().min(1),
  driverName: z.string().optional(),
  area: z.string().optional(),
});
export type DeliveryRouteInput = z.infer<typeof deliveryRouteInput>;

export async function listDeliveryRoutes(tenantId: string) {
  return db.query.deliveryRoutes.findMany({
    where: eq(deliveryRoutes.tenantId, tenantId),
    orderBy: (r, { asc }) => [asc(r.name)],
  });
}

export async function createDeliveryRoute(tenantId: string, input: DeliveryRouteInput) {
  const [route] = await db
    .insert(deliveryRoutes)
    .values({ tenantId, name: input.name, driverName: input.driverName, area: input.area })
    .returning();
  if (!route) throw new Error("Failed to create delivery route");
  return route;
}

export async function setDeliveryRouteActive(tenantId: string, routeId: string, active: boolean) {
  const existing = await db.query.deliveryRoutes.findFirst({
    where: and(eq(deliveryRoutes.id, routeId), eq(deliveryRoutes.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Delivery route not found");

  const [updated] = await db
    .update(deliveryRoutes)
    .set({ active, updatedAt: new Date() })
    .where(eq(deliveryRoutes.id, routeId))
    .returning();
  return updated;
}
