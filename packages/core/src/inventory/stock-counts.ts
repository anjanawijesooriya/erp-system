import { and, eq, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { stockBalances, stockCounts, stockCountLines } from "@erp/db/schema";
import { postMovement } from "./movements";
import { getAccessibleWarehouseIds } from "./warehouses";
import type { StartStockCountInput } from "./schemas";

/**
 * Captures the system quantity (summed across any batches — stock counts
 * don't track per-batch variance yet) and the counted quantity for each
 * line, leaving the count `open` for a second person to approve. The
 * variance isn't posted until approveStockCount runs, so the person who
 * counted the stock can't also unilaterally post the variance they typed.
 */
export async function submitStockCount(
  tenantId: string,
  userId: string,
  input: StartStockCountInput & { countedQuantities: Record<string, number> },
) {
  return db.transaction(async (tx) => {
    const [count] = await tx
      .insert(stockCounts)
      .values({
        tenantId,
        warehouseId: input.warehouseId,
        note: input.note,
        status: "open",
        createdByUserId: userId,
      })
      .returning();
    if (!count) throw new Error("Failed to create stock count");

    for (const productVariantId of input.productVariantIds) {
      const [systemTotal] = await tx
        .select({ total: sql<string>`coalesce(sum(${stockBalances.quantity}), 0)` })
        .from(stockBalances)
        .where(
          and(
            eq(stockBalances.warehouseId, input.warehouseId),
            eq(stockBalances.productVariantId, productVariantId),
          ),
        );

      const systemQuantity = Number(systemTotal?.total ?? 0);
      const countedQuantity = input.countedQuantities[productVariantId] ?? systemQuantity;

      await tx.insert(stockCountLines).values({
        stockCountId: count.id,
        productVariantId,
        systemQuantity: systemQuantity.toString(),
        countedQuantity: countedQuantity.toString(),
      });
    }

    return count;
  });
}

/**
 * Posts the variance for every line of an `open` count and finalizes it.
 * Requires a different user from the one who submitted the count, so the
 * counter can't also be the approver of their own numbers.
 */
export async function approveStockCount(tenantId: string, userId: string, stockCountId: string) {
  return db.transaction(async (tx) => {
    const count = await tx.query.stockCounts.findFirst({
      where: and(eq(stockCounts.id, stockCountId), eq(stockCounts.tenantId, tenantId)),
      with: { lines: true },
    });
    if (!count) throw new Error("Stock count not found");
    if (count.status !== "open") throw new Error("Only a pending stock count can be approved");
    if (count.createdByUserId === userId) {
      throw new Error("A stock count must be approved by someone other than who submitted it");
    }

    for (const line of count.lines) {
      const systemQuantity = Number(line.systemQuantity);
      const countedQuantity = Number(line.countedQuantity);
      const variance = countedQuantity - systemQuantity;
      if (Math.abs(variance) > 0.0001) {
        await postMovement(tx, {
          tenantId,
          warehouseId: count.warehouseId,
          productVariantId: line.productVariantId,
          movementType: "stock_count",
          direction: variance > 0 ? "in" : "out",
          quantity: Math.abs(variance),
          referenceType: "stock_count",
          referenceId: count.id,
          note: `Stock count variance (${count.note ?? "no note"})`,
          createdByUserId: userId,
        });
      }
    }

    const [finalized] = await tx
      .update(stockCounts)
      .set({ status: "finalized", finalizedByUserId: userId, finalizedAt: new Date() })
      .where(eq(stockCounts.id, count.id))
      .returning();

    return finalized ?? count;
  });
}

/** Cancels a pending count without posting anything — no second-approver requirement, since nothing has moved yet. */
export async function rejectStockCount(tenantId: string, userId: string, stockCountId: string) {
  const existing = await db.query.stockCounts.findFirst({
    where: and(eq(stockCounts.id, stockCountId), eq(stockCounts.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Stock count not found");
  if (existing.status !== "open") throw new Error("Only a pending stock count can be rejected");

  const [rejected] = await db
    .update(stockCounts)
    .set({ status: "cancelled", finalizedByUserId: userId, finalizedAt: new Date() })
    .where(eq(stockCounts.id, stockCountId))
    .returning();
  return rejected;
}

/** `branchIds`: the caller's accessible branches; `null`/omitted means unrestricted. */
export async function listStockCounts(tenantId: string, branchIds?: string[] | null) {
  const rows = await db.query.stockCounts.findMany({
    where: eq(stockCounts.tenantId, tenantId),
    orderBy: (c, { desc }) => [desc(c.createdAt)],
    with: { lines: { with: { productVariant: true } }, warehouse: true, createdBy: true },
  });

  if (!branchIds) return rows;
  const accessibleWarehouseIds = new Set(await getAccessibleWarehouseIds(tenantId, branchIds));
  return rows.filter((c) => accessibleWarehouseIds.has(c.warehouseId));
}
