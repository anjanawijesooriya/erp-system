import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { productVariants, products, stockBalances, stockMovements, tenants, warehouses } from "@erp/db/schema";
import { getAccessibleWarehouseIds } from "../inventory/warehouses";

/**
 * "weighted_average" costs each row at stockBalances.averageCost (the
 * ledger's running weighted-average, the default). "latest_cost" instead
 * costs every unit of a variant at that variant's most recent "in"
 * movement's unitCost, tenant-wide — read straight from the stockMovements
 * ledger, no extra column needed. Either way, quantity itself is never
 * recomputed here — it's still the materialized stockBalances total.
 */
export async function getStockValuation(tenantId: string, branchId?: string) {
  const tenant = await db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) });
  const method = tenant?.inventoryValuationMethod ?? "weighted_average";
  const accessibleWarehouseIds = branchId ? await getAccessibleWarehouseIds(tenantId, [branchId]) : null;

  const rows = await db
    .select({
      warehouseId: stockBalances.warehouseId,
      warehouseName: warehouses.name,
      productVariantId: stockBalances.productVariantId,
      sku: productVariants.sku,
      productName: products.name,
      quantity: sql<string>`sum(${stockBalances.quantity})`,
      averageCostValue: sql<string>`sum(${stockBalances.quantity} * ${stockBalances.averageCost})`,
    })
    .from(stockBalances)
    .innerJoin(warehouses, eq(warehouses.id, stockBalances.warehouseId))
    .innerJoin(productVariants, eq(productVariants.id, stockBalances.productVariantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      and(
        eq(stockBalances.tenantId, tenantId),
        accessibleWarehouseIds ? inArray(warehouses.id, accessibleWarehouseIds) : undefined,
      ),
    )
    .groupBy(
      stockBalances.warehouseId,
      warehouses.name,
      stockBalances.productVariantId,
      productVariants.sku,
      products.name,
    )
    .having(sql`sum(${stockBalances.quantity}) > 0`);

  let withValue: { warehouseId: string; warehouseName: string; productVariantId: string; sku: string; productName: string; quantity: string; value: string }[];

  if (method === "latest_cost") {
    const variantIds = Array.from(new Set(rows.map((r) => r.productVariantId)));
    const latestCosts = new Map<string, number>();
    // Only movements that establish a genuine new purchase cost — GRNs and
    // opening balances. Adjustments, transfers, stock counts and branch
    // syncs carry a cost snapshot (sometimes 0) rather than a new purchase
    // price, so they're excluded or they'd make "latest cost" meaningless.
    const COST_ESTABLISHING_TYPES: ("grn" | "opening_balance")[] = ["grn", "opening_balance"];
    for (const variantId of variantIds) {
      const [latest] = await db
        .select({ unitCost: stockMovements.unitCost })
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.tenantId, tenantId),
            eq(stockMovements.productVariantId, variantId),
            eq(stockMovements.direction, "in"),
            inArray(stockMovements.movementType, COST_ESTABLISHING_TYPES),
          ),
        )
        .orderBy(sql`${stockMovements.createdAt} desc`)
        .limit(1);
      latestCosts.set(variantId, latest ? Number(latest.unitCost) : 0);
    }
    withValue = rows.map((r) => ({
      ...r,
      value: (Number(r.quantity) * (latestCosts.get(r.productVariantId) ?? 0)).toFixed(4),
    }));
  } else {
    withValue = rows.map((r) => ({ ...r, value: r.averageCostValue }));
  }

  withValue.sort((a, b) => Number(b.value) - Number(a.value));
  const totalValue = withValue.reduce((sum, r) => sum + Number(r.value), 0);
  return { rows: withValue, totalValue: totalValue.toFixed(2), method };
}
