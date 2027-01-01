import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";

export async function setRecycleBinEnabled(tenantId: string, enabled: boolean) {
  const [row] = await db
    .update(tenants)
    .set({ recycleBinEnabled: enabled, updatedAt: new Date() })
    .where(eq(tenants.id, tenantId))
    .returning();
  if (!row) throw new Error("Tenant not found");
  return row;
}
