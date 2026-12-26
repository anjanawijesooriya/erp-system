import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { giftVouchers } from "@erp/db/schema";

export const giftVoucherInput = z.object({
  code: z.string().min(1),
  amount: z.coerce.number().positive(),
  issuedToCustomerId: z.string().uuid().optional(),
});
export type GiftVoucherInput = z.infer<typeof giftVoucherInput>;

export async function listGiftVouchers(tenantId: string) {
  return db.query.giftVouchers.findMany({
    where: eq(giftVouchers.tenantId, tenantId),
    orderBy: desc(giftVouchers.createdAt),
    with: { issuedToCustomer: true },
  });
}

export async function issueGiftVoucher(tenantId: string, input: GiftVoucherInput) {
  const existing = await db.query.giftVouchers.findFirst({
    where: and(eq(giftVouchers.tenantId, tenantId), eq(giftVouchers.code, input.code)),
  });
  if (existing) throw new Error(`Voucher code "${input.code}" is already in use`);

  const [voucher] = await db
    .insert(giftVouchers)
    .values({
      tenantId,
      code: input.code,
      initialAmount: input.amount.toString(),
      balance: input.amount.toString(),
      issuedToCustomerId: input.issuedToCustomerId,
    })
    .returning();
  if (!voucher) throw new Error("Failed to issue gift voucher");
  return voucher;
}

export async function redeemGiftVoucher(tenantId: string, voucherId: string, amount: number) {
  const existing = await db.query.giftVouchers.findFirst({
    where: and(eq(giftVouchers.id, voucherId), eq(giftVouchers.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Gift voucher not found");
  if (existing.status !== "active") throw new Error("This voucher is no longer active");

  const balance = Number(existing.balance);
  if (amount > balance) throw new Error(`Voucher only has ${balance.toFixed(2)} remaining`);

  const newBalance = balance - amount;
  const [updated] = await db
    .update(giftVouchers)
    .set({ balance: newBalance.toString(), status: newBalance === 0 ? "redeemed" : "active", updatedAt: new Date() })
    .where(eq(giftVouchers.id, voucherId))
    .returning();
  return updated;
}
