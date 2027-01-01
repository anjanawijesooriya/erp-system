import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { productReorderLevels, productVariants, products, stockBalances, stockMovements, warehouses } from "@erp/db/schema";
import { getAccessibleWarehouseIds } from "./warehouses";

/**
 * Stock on hand per (warehouse, variant), summed across batches.
 * `branchIds`: the caller's accessible branches (from
 * `getUserAccessibleBranchIds`); `null`/omitted means unrestricted.
 */
export async function listStockOnHand(tenantId: string, warehouseId?: string, branchIds?: string[] | null) {
  const accessibleWarehouseIds = branchIds ? await getAccessibleWarehouseIds(tenantId, branchIds) : null;
  return db
    .select({
      warehouseId: stockBalances.warehouseId,
      warehouseName: warehouses.name,
      productVariantId: stockBalances.productVariantId,
      sku: productVariants.sku,
      productName: products.name,
      quantity: sql<string>`sum(${stockBalances.quantity})`,
      averageCost: sql<string>`
        case when sum(${stockBalances.quantity}) = 0 then 0
        else sum(${stockBalances.quantity} * ${stockBalances.averageCost}) / sum(${stockBalances.quantity})
        end`,
      sellingPrice: productVariants.sellingPrice,
    })
    .from(stockBalances)
    .innerJoin(warehouses, eq(warehouses.id, stockBalances.warehouseId))
    .innerJoin(productVariants, eq(productVariants.id, stockBalances.productVariantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      and(
        eq(stockBalances.tenantId, tenantId),
        warehouseId ? eq(stockBalances.warehouseId, warehouseId) : undefined,
        accessibleWarehouseIds ? inArray(stockBalances.warehouseId, accessibleWarehouseIds) : undefined,
      ),
    )
    .groupBy(
      stockBalances.warehouseId,
      warehouses.name,
      stockBalances.productVariantId,
      productVariants.sku,
      products.name,
      productVariants.sellingPrice,
    )
    .orderBy(products.name);
}

/** Batch-tracked stock items — for a product picker on the Batches view. */
export async function listBatchTrackedVariants(tenantId: string) {
  return db
    .select({ id: productVariants.id, sku: productVariants.sku, name: products.name, variantName: productVariants.name })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(and(eq(productVariants.tenantId, tenantId), eq(products.tracksBatches, true)))
    .orderBy(products.name);
}

/**
 * Per-batch stock on hand for one variant, across warehouses — each row's
 * expiry comes from the most recent movement on that (warehouse, batch),
 * since stock_balances only materializes qty/cost, not expiry.
 */
export async function listBatchesForVariant(tenantId: string, productVariantId: string) {
  const balances = await db
    .select({
      warehouseId: stockBalances.warehouseId,
      warehouseName: warehouses.name,
      batchNumber: stockBalances.batchNumber,
      quantity: stockBalances.quantity,
      averageCost: stockBalances.averageCost,
    })
    .from(stockBalances)
    .innerJoin(warehouses, eq(warehouses.id, stockBalances.warehouseId))
    .where(
      and(
        eq(stockBalances.tenantId, tenantId),
        eq(stockBalances.productVariantId, productVariantId),
        gt(stockBalances.quantity, "0"),
      ),
    )
    .orderBy(warehouses.name, stockBalances.batchNumber);

  const expiryByBatch = new Map<string, string | null>();
  for (const row of balances) {
    if (!row.batchNumber) continue;
    const key = `${row.warehouseId}:${row.batchNumber}`;
    if (expiryByBatch.has(key)) continue;
    const [movement] = await db
      .select({ expiryDate: stockMovements.expiryDate })
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.tenantId, tenantId),
          eq(stockMovements.warehouseId, row.warehouseId),
          eq(stockMovements.productVariantId, productVariantId),
          eq(stockMovements.batchNumber, row.batchNumber),
        ),
      )
      .orderBy(desc(stockMovements.createdAt))
      .limit(1);
    expiryByBatch.set(key, movement?.expiryDate ?? null);
  }

  return balances.map((row) => ({
    ...row,
    expiryDate: row.batchNumber ? (expiryByBatch.get(`${row.warehouseId}:${row.batchNumber}`) ?? null) : null,
  }));
}

/**
 * Items at or below their reorder level for the warehouse they're configured in.
 * `branchIds`: the caller's accessible branches; `null`/omitted means unrestricted.
 */
export async function listLowStock(tenantId: string, branchIds?: string[] | null) {
  const accessibleWarehouseIds = branchIds ? await getAccessibleWarehouseIds(tenantId, branchIds) : null;
  const rows = await db
    .select({
      warehouseId: productReorderLevels.warehouseId,
      warehouseName: warehouses.name,
      productVariantId: productReorderLevels.productVariantId,
      sku: productVariants.sku,
      productName: products.name,
      reorderLevel: productReorderLevels.reorderLevel,
      reorderQty: productReorderLevels.reorderQty,
      onHand: sql<string>`coalesce((
        select sum(${stockBalances.quantity}) from ${stockBalances}
        where ${stockBalances.warehouseId} = ${productReorderLevels.warehouseId}
        and ${stockBalances.productVariantId} = ${productReorderLevels.productVariantId}
      ), 0)`,
    })
    .from(productReorderLevels)
    .innerJoin(warehouses, eq(warehouses.id, productReorderLevels.warehouseId))
    .innerJoin(productVariants, eq(productVariants.id, productReorderLevels.productVariantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      and(
        eq(productReorderLevels.tenantId, tenantId),
        accessibleWarehouseIds ? inArray(productReorderLevels.warehouseId, accessibleWarehouseIds) : undefined,
      ),
    );

  return rows.filter((r) => Number(r.onHand) <= Number(r.reorderLevel));
}
