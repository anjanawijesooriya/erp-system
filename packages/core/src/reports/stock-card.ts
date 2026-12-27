import { and, asc, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { stockMovements, warehouses } from "@erp/db/schema";

export interface StockCardEntry {
  id: string;
  date: Date;
  warehouseName: string;
  movementType: string;
  direction: "in" | "out";
  quantity: number;
  unitCost: number;
  referenceType: string;
  balance: number;
}

/**
 * Every stock movement for one product variant, oldest first, with a
 * running quantity balance — AsipBook's "Stock Card": a per-item ledger,
 * the inventory equivalent of the Supplier Cash Book. Scoped to a single
 * warehouse when given, otherwise a combined balance across all of them.
 */
export async function getStockCard(tenantId: string, productVariantId: string, warehouseId?: string): Promise<StockCardEntry[]> {
  const rows = await db
    .select({
      id: stockMovements.id,
      date: stockMovements.createdAt,
      warehouseName: warehouses.name,
      movementType: stockMovements.movementType,
      direction: stockMovements.direction,
      quantity: stockMovements.quantity,
      unitCost: stockMovements.unitCost,
      referenceType: stockMovements.referenceType,
    })
    .from(stockMovements)
    .innerJoin(warehouses, eq(warehouses.id, stockMovements.warehouseId))
    .where(
      and(
        eq(stockMovements.tenantId, tenantId),
        eq(stockMovements.productVariantId, productVariantId),
        warehouseId ? eq(stockMovements.warehouseId, warehouseId) : undefined,
      ),
    )
    .orderBy(asc(stockMovements.createdAt));

  let balance = 0;
  return rows.map((r) => {
    const qty = Number(r.quantity);
    balance += r.direction === "in" ? qty : -qty;
    return {
      id: r.id,
      date: r.date,
      warehouseName: r.warehouseName,
      movementType: r.movementType,
      direction: r.direction,
      quantity: qty,
      unitCost: Number(r.unitCost),
      referenceType: r.referenceType,
      balance,
    };
  });
}
