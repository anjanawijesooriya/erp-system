import { and, eq, inArray } from "drizzle-orm";
import { db } from "@erp/db";
import { warehouses, warehouseBranchAccess } from "@erp/db/schema";
import type { WarehouseInput } from "./schemas";

/**
 * Warehouse ids any of `branchIds` may use, via `warehouse_branch_access`
 * (which always includes a warehouse's own home branch — see
 * `createWarehouse`). This is the single place branch-scoping filters
 * should go through instead of comparing `warehouses.branchId` directly,
 * so a warehouse shared across branches is visible to all of them.
 */
export async function getAccessibleWarehouseIds(tenantId: string, branchIds: string[]): Promise<string[]> {
  if (branchIds.length === 0) return [];
  const rows = await db
    .selectDistinct({ warehouseId: warehouseBranchAccess.warehouseId })
    .from(warehouseBranchAccess)
    .where(and(eq(warehouseBranchAccess.tenantId, tenantId), inArray(warehouseBranchAccess.branchId, branchIds)));
  return rows.map((r) => r.warehouseId);
}

export class WarehouseAccessDeniedError extends Error {
  constructor() {
    super("You don't have access to that warehouse.");
    this.name = "WarehouseAccessDeniedError";
  }
}

/**
 * Throws unless `warehouseId` is one the caller may act on. `branchIds`:
 * the caller's accessible branches (from `getUserAccessibleBranchIds`) —
 * `null` means an unrestricted (tenant-wide) role, which can use any
 * warehouse in the tenant. Call this before any warehouse-scoped mutation
 * (stock adjustment, trade-in, break-package, ...) whose permission check
 * alone doesn't carry a branchId.
 */
export async function assertWarehouseAccessible(tenantId: string, branchIds: string[] | null, warehouseId: string) {
  if (!branchIds) return;
  const accessibleWarehouseIds = await getAccessibleWarehouseIds(tenantId, branchIds);
  if (!accessibleWarehouseIds.includes(warehouseId)) throw new WarehouseAccessDeniedError();
}

/**
 * `branchIds`: pass the caller's accessible branches (from
 * `getUserAccessibleBranchIds`) to limit results to those branches;
 * `null`/omitted means unrestricted (tenant-wide role) — no filter.
 */
export async function listWarehouses(tenantId: string, branchIds?: string[] | null) {
  const accessibleWarehouseIds = branchIds ? await getAccessibleWarehouseIds(tenantId, branchIds) : null;
  return db.query.warehouses.findMany({
    where: and(
      eq(warehouses.tenantId, tenantId),
      accessibleWarehouseIds ? inArray(warehouses.id, accessibleWarehouseIds) : undefined,
    ),
    orderBy: (w, { asc }) => [asc(w.name)],
    with: { branch: true, branchAccess: { with: { branch: true } } },
  });
}

/** Creating a warehouse always grants its own home branch access — the other branches it's shared with, if any, are granted separately via `grantWarehouseBranchAccess`. */
export async function createWarehouse(tenantId: string, input: WarehouseInput) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(warehouses)
      .values({ tenantId, branchId: input.branchId, name: input.name, code: input.code })
      .returning();
    if (!row) throw new Error("Failed to create warehouse");
    await tx.insert(warehouseBranchAccess).values({ tenantId, warehouseId: row.id, branchId: input.branchId });
    return row;
  });
}

export async function listWarehouseBranchAccess(tenantId: string, warehouseId: string) {
  return db.query.warehouseBranchAccess.findMany({
    where: and(eq(warehouseBranchAccess.tenantId, tenantId), eq(warehouseBranchAccess.warehouseId, warehouseId)),
    with: { branch: true },
  });
}

/** Grants a branch access to an existing warehouse — the "shared warehouse" case. No-ops if already granted. */
export async function grantWarehouseBranchAccess(tenantId: string, warehouseId: string, branchId: string) {
  const warehouse = await db.query.warehouses.findFirst({
    where: and(eq(warehouses.id, warehouseId), eq(warehouses.tenantId, tenantId)),
  });
  if (!warehouse) throw new Error("Warehouse not found");

  const [row] = await db
    .insert(warehouseBranchAccess)
    .values({ tenantId, warehouseId, branchId })
    .onConflictDoNothing()
    .returning();
  return row;
}

/** A warehouse's home branch (`warehouses.branchId`) can't be revoked here — reassign the warehouse's home branch first if that's really the intent. */
export async function revokeWarehouseBranchAccess(tenantId: string, warehouseId: string, branchId: string) {
  const warehouse = await db.query.warehouses.findFirst({
    where: and(eq(warehouses.id, warehouseId), eq(warehouses.tenantId, tenantId)),
  });
  if (!warehouse) throw new Error("Warehouse not found");
  if (warehouse.branchId === branchId) {
    throw new Error("Can't remove the home branch's access to its own warehouse.");
  }

  await db
    .delete(warehouseBranchAccess)
    .where(
      and(
        eq(warehouseBranchAccess.tenantId, tenantId),
        eq(warehouseBranchAccess.warehouseId, warehouseId),
        eq(warehouseBranchAccess.branchId, branchId),
      ),
    );
}
