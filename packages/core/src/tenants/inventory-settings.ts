import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";

export const INVENTORY_VALUATION_METHODS = ["weighted_average", "latest_cost"] as const;
export type InventoryValuationMethod = (typeof INVENTORY_VALUATION_METHODS)[number];

export async function setInventoryValuationMethod(tenantId: string, method: InventoryValuationMethod) {
  const [row] = await db
    .update(tenants)
    .set({ inventoryValuationMethod: method, updatedAt: new Date() })
    .where(eq(tenants.id, tenantId))
    .returning();
  if (!row) throw new Error("Tenant not found");
  return row;
}
