import { and, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { posHeldSales } from "@erp/db/schema";

export interface HeldSaleCartLine {
  productVariantId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
}

export interface HeldSaleInput {
  branchId: string;
  customerId?: string;
  method: "cash" | "bank" | "cheque" | "card" | "online" | "koko" | "mintpay" | "payzy" | "amex";
  tendered?: string;
  overallDiscountPercent: number;
  cart: HeldSaleCartLine[];
}

const MAX_HELD_SALES_PER_BRANCH = 5;

export async function listHeldSales(tenantId: string, branchId: string) {
  return db.query.posHeldSales.findMany({
    where: and(eq(posHeldSales.tenantId, tenantId), eq(posHeldSales.branchId, branchId)),
    orderBy: (h, { asc }) => [asc(h.createdAt)],
  });
}

export async function holdPosSale(tenantId: string, userId: string, input: HeldSaleInput) {
  const existing = await listHeldSales(tenantId, input.branchId);
  if (existing.length >= MAX_HELD_SALES_PER_BRANCH) {
    throw new Error(`You can hold up to ${MAX_HELD_SALES_PER_BRANCH} sales per branch at once — resume or discard one first.`);
  }
  const [row] = await db
    .insert(posHeldSales)
    .values({
      tenantId,
      branchId: input.branchId,
      heldByUserId: userId,
      customerId: input.customerId,
      method: input.method,
      tendered: input.tendered,
      overallDiscountPercent: String(input.overallDiscountPercent),
      cart: input.cart,
    })
    .returning();
  return row;
}

/** Removes and returns the held sale — resuming it at the terminal is destructive by design (no two cashiers should pick up the same hold). */
export async function getHeldSale(tenantId: string, id: string) {
  return db.query.posHeldSales.findFirst({
    where: and(eq(posHeldSales.id, id), eq(posHeldSales.tenantId, tenantId)),
  });
}

export async function resumeHeldSale(tenantId: string, id: string) {
  const [row] = await db
    .delete(posHeldSales)
    .where(and(eq(posHeldSales.id, id), eq(posHeldSales.tenantId, tenantId)))
    .returning();
  if (!row) throw new Error("Held sale not found");
  return row;
}

export async function discardHeldSale(tenantId: string, id: string) {
  await db.delete(posHeldSales).where(and(eq(posHeldSales.id, id), eq(posHeldSales.tenantId, tenantId)));
}
