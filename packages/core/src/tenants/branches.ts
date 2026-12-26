import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { branches, warehouses, stockBalances } from "@erp/db/schema";
import { assertWithinLimit } from "../plans/feature-gate";
import { postMovement } from "../inventory/movements";

export const branchInput = z.object({
  name: z.string().min(1).max(200),
  code: z.string().min(1).max(20),
  address: z.string().max(500).optional(),
});
export type BranchInput = z.infer<typeof branchInput>;

export const BRANCH_STOCK_SYNC_MODES = ["none", "sync_with_main", "sync_all"] as const;
export type BranchStockSyncMode = (typeof BRANCH_STOCK_SYNC_MODES)[number];

export async function listBranches(tenantId: string) {
  return db.query.branches.findMany({ where: eq(branches.tenantId, tenantId), orderBy: (b, { asc }) => [asc(b.name)] });
}

export async function createBranch(tenantId: string, input: BranchInput) {
  await assertWithinLimit(tenantId, "maxBranches");
  const [row] = await db
    .insert(branches)
    .values({ tenantId, name: input.name, code: input.code, address: input.address })
    .returning();
  return row;
}

export async function setBranchStockSyncMode(tenantId: string, branchId: string, mode: BranchStockSyncMode) {
  const [row] = await db
    .update(branches)
    .set({ stockSyncMode: mode, updatedAt: new Date() })
    .where(and(eq(branches.id, branchId), eq(branches.tenantId, tenantId), eq(branches.isHeadOffice, false)))
    .returning();
  if (!row) throw new Error("Branch not found, or head office can't have a sync mode");
  return row;
}

/**
 * One-directional mirror: brings this branch's default warehouse to the
 * same on-hand quantity as head office's, per product variant, by posting
 * adjustment movements for the difference (never a direct balance edit —
 * every stock change still goes through the ledger). Requires the branch
 * to have `stockSyncMode` other than "none" and at least one warehouse of
 * its own; picks the first (oldest) warehouse as the sync target.
 */
export async function syncBranchStock(tenantId: string, branchId: string, userId: string) {
  const branch = await db.query.branches.findFirst({ where: and(eq(branches.id, branchId), eq(branches.tenantId, tenantId)) });
  if (!branch) throw new Error("Branch not found");
  if (branch.isHeadOffice) throw new Error("Head office is the sync source, not a sync target");
  if (branch.stockSyncMode === "none") throw new Error("This branch's sync mode is set to none");

  const headOffice = await db.query.branches.findFirst({ where: and(eq(branches.tenantId, tenantId), eq(branches.isHeadOffice, true)) });
  if (!headOffice) throw new Error("This tenant has no head office branch");

  const [hqWarehouses, branchWarehouses] = await Promise.all([
    db.query.warehouses.findMany({ where: and(eq(warehouses.tenantId, tenantId), eq(warehouses.branchId, headOffice.id)) }),
    db.query.warehouses.findMany({ where: and(eq(warehouses.tenantId, tenantId), eq(warehouses.branchId, branch.id)), orderBy: (w, { asc }) => [asc(w.createdAt)] }),
  ]);
  const targetWarehouse = branchWarehouses[0];
  if (!targetWarehouse) throw new Error("This branch has no warehouse to sync into yet");

  const hqWarehouseIds = hqWarehouses.map((w) => w.id);
  const hqBalances = hqWarehouseIds.length
    ? await db.query.stockBalances.findMany({ where: and(eq(stockBalances.tenantId, tenantId)) })
    : [];
  const hqTotalsByVariant = new Map<string, number>();
  for (const b of hqBalances) {
    if (!hqWarehouseIds.includes(b.warehouseId)) continue;
    hqTotalsByVariant.set(b.productVariantId, (hqTotalsByVariant.get(b.productVariantId) ?? 0) + Number(b.quantity));
  }

  const branchBalances = await db.query.stockBalances.findMany({ where: eq(stockBalances.warehouseId, targetWarehouse.id) });
  const branchTotalsByVariant = new Map<string, number>();
  for (const b of branchBalances) {
    branchTotalsByVariant.set(b.productVariantId, (branchTotalsByVariant.get(b.productVariantId) ?? 0) + Number(b.quantity));
  }

  const variantIds = new Set([...hqTotalsByVariant.keys(), ...branchTotalsByVariant.keys()]);
  let changed = 0;

  await db.transaction(async (tx) => {
    for (const variantId of variantIds) {
      const hqQty = hqTotalsByVariant.get(variantId) ?? 0;
      const branchQty = branchTotalsByVariant.get(variantId) ?? 0;
      const delta = hqQty - branchQty;
      if (Math.abs(delta) < 0.0001) continue;

      await postMovement(tx, {
        tenantId,
        warehouseId: targetWarehouse.id,
        productVariantId: variantId,
        movementType: delta > 0 ? "adjustment_in" : "adjustment_out",
        direction: delta > 0 ? "in" : "out",
        quantity: Math.abs(delta),
        referenceType: "branch_sync",
        referenceId: headOffice.id,
        note: `Synced from head office (${headOffice.name})`,
        createdByUserId: userId,
      });
      changed++;
    }

    await tx.update(branches).set({ lastSyncedAt: new Date() }).where(eq(branches.id, branch.id));
  });

  return { syncedVariantCount: changed };
}

/** Runs syncBranchStock for every non-head-office branch set to "sync_all". */
export async function syncAllBranches(tenantId: string, userId: string) {
  const toSync = await db.query.branches.findMany({
    where: and(eq(branches.tenantId, tenantId), eq(branches.stockSyncMode, "sync_all"), ne(branches.isHeadOffice, true)),
  });
  const results: { branchId: string; branchName: string; syncedVariantCount: number }[] = [];
  for (const b of toSync) {
    const result = await syncBranchStock(tenantId, b.id, userId);
    results.push({ branchId: b.id, branchName: b.name, ...result });
  }
  return results;
}
