import { and, eq, inArray } from "drizzle-orm";
import { db } from "@erp/db";
import { warehouses } from "@erp/db/schema";
import type { WarehouseInput } from "./schemas";

/**
 * `branchIds`: pass the caller's accessible branches (from
 * `getUserAccessibleBranchIds`) to limit results to those branches;
 * `null`/omitted means unrestricted (tenant-wide role) — no filter.
 */
export async function listWarehouses(tenantId: string, branchIds?: string[] | null) {
  return db.query.warehouses.findMany({
    where: and(
      eq(warehouses.tenantId, tenantId),
      branchIds ? inArray(warehouses.branchId, branchIds) : undefined,
    ),
    orderBy: (w, { asc }) => [asc(w.name)],
    with: { branch: true },
  });
}

export async function createWarehouse(tenantId: string, input: WarehouseInput) {
  const [row] = await db
    .insert(warehouses)
    .values({ tenantId, branchId: input.branchId, name: input.name, code: input.code })
    .returning();
  return row;
}
