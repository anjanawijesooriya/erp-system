import { and, eq, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { productReorderLevels, productVariants, products, stockBalances, warehouses } from "@erp/db/schema";
import type { ReorderLevelInput } from "./schemas";

export async function setReorderLevel(tenantId: string, input: ReorderLevelInput) {
  const [row] = await db
    .insert(productReorderLevels)
    .values({
      tenantId,
      warehouseId: input.warehouseId,
      productVariantId: input.productVariantId,
      reorderLevel: input.reorderLevel.toString(),
      reorderQty: input.reorderQty.toString(),
    })
    .onConflictDoUpdate({
      target: [productReorderLevels.warehouseId, productReorderLevels.productVariantId],
      set: { reorderLevel: input.reorderLevel.toString(), reorderQty: input.reorderQty.toString() },
    })
    .returning();
  return row;
}

export async function getReorderLevel(warehouseId: string, productVariantId: string) {
  return db.query.productReorderLevels.findFirst({
    where: and(
      eq(productReorderLevels.warehouseId, warehouseId),
      eq(productReorderLevels.productVariantId, productVariantId),
    ),
  });
}

/**
 * Variants whose stock in some warehouse has dropped below the reorder
 * level set for it, aggregated across warehouses (a purchase order here is
 * per-branch, not per-warehouse, so the suggestion is "buy more of this
 * item," leaving which branch/supplier to the person creating the PO).
 * `suggestedQty` sums each shortfall's own `reorderQty`, not a shared one.
 */
export async function listReorderSuggestions(tenantId: string) {
  const rows = await db
    .select({
      productVariantId: productReorderLevels.productVariantId,
      sku: productVariants.sku,
      productName: products.name,
      variantName: productVariants.name,
      warehouseName: warehouses.name,
      reorderLevel: productReorderLevels.reorderLevel,
      reorderQty: productReorderLevels.reorderQty,
      onHand: sql<string>`coalesce((
        select sum(${stockBalances.quantity})
        from ${stockBalances}
        where ${stockBalances.warehouseId} = ${productReorderLevels.warehouseId}
          and ${stockBalances.productVariantId} = ${productReorderLevels.productVariantId}
      ), 0)`,
    })
    .from(productReorderLevels)
    .innerJoin(productVariants, eq(productVariants.id, productReorderLevels.productVariantId))
    .innerJoin(products, eq(products.id, productVariants.productId))
    .innerJoin(warehouses, eq(warehouses.id, productReorderLevels.warehouseId))
    .where(eq(productReorderLevels.tenantId, tenantId));

  const short = rows.filter((r) => Number(r.onHand) < Number(r.reorderLevel));

  const byVariant = new Map<
    string,
    { productVariantId: string; label: string; suggestedQty: number; shortages: { warehouseName: string; onHand: number; reorderLevel: number }[] }
  >();
  for (const r of short) {
    const label = `${r.sku} — ${r.productName}${r.variantName !== "Default" ? ` (${r.variantName})` : ""}`;
    const existing = byVariant.get(r.productVariantId);
    const shortage = { warehouseName: r.warehouseName, onHand: Number(r.onHand), reorderLevel: Number(r.reorderLevel) };
    if (existing) {
      existing.suggestedQty += Number(r.reorderQty);
      existing.shortages.push(shortage);
    } else {
      byVariant.set(r.productVariantId, {
        productVariantId: r.productVariantId,
        label,
        suggestedQty: Number(r.reorderQty),
        shortages: [shortage],
      });
    }
  }
  return Array.from(byVariant.values());
}
