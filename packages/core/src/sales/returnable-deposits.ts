import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { returnableDeposits } from "@erp/db/schema";

export const returnableDepositInput = z.object({
  customerId: z.string().uuid(),
  branchId: z.string().uuid().optional(),
  itemName: z.string().min(1),
  quantity: z.coerce.number().positive().default(1),
  depositAmount: z.coerce.number().positive(),
});
export type ReturnableDepositInput = z.infer<typeof returnableDepositInput>;

export async function getReturnableDeposit(tenantId: string, depositId: string) {
  return db.query.returnableDeposits.findFirst({
    where: and(eq(returnableDeposits.id, depositId), eq(returnableDeposits.tenantId, tenantId)),
  });
}

export async function listReturnableDeposits(tenantId: string, branchId?: string) {
  return db.query.returnableDeposits.findMany({
    where: branchId
      ? and(eq(returnableDeposits.tenantId, tenantId), eq(returnableDeposits.branchId, branchId))
      : eq(returnableDeposits.tenantId, tenantId),
    orderBy: desc(returnableDeposits.createdAt),
    with: { customer: true },
  });
}

export async function createReturnableDeposit(tenantId: string, input: ReturnableDepositInput) {
  const [deposit] = await db
    .insert(returnableDeposits)
    .values({
      tenantId,
      customerId: input.customerId,
      branchId: input.branchId,
      itemName: input.itemName,
      quantity: input.quantity.toString(),
      depositAmount: input.depositAmount.toString(),
    })
    .returning();
  if (!deposit) throw new Error("Failed to create returnable deposit");
  return deposit;
}

/** Marks a deposit as returned — the item and its deposit have both come back from the customer. */
export async function returnDeposit(tenantId: string, depositId: string) {
  const existing = await db.query.returnableDeposits.findFirst({
    where: and(eq(returnableDeposits.id, depositId), eq(returnableDeposits.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Deposit not found");
  if (existing.status === "returned") throw new Error("Deposit is already marked as returned");

  const [updated] = await db
    .update(returnableDeposits)
    .set({ status: "returned", returnedAt: new Date(), updatedAt: new Date() })
    .where(eq(returnableDeposits.id, depositId))
    .returning();
  return updated;
}
