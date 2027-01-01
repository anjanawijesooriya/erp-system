import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { giftVouchers } from "@erp/db/schema";
import { postGiftVoucherIssueJournal } from "../accounting/auto-posting";
import type { DbTx } from "../tenant-context";

const voucherIssuePaymentMethodSchema = z.enum(["cash", "bank", "cheque", "card", "online", "koko", "mintpay", "payzy", "amex"]);

export const giftVoucherInput = z.object({
  code: z.string().min(1),
  amount: z.coerce.number().positive(),
  branchId: z.string().uuid(),
  method: voucherIssuePaymentMethodSchema,
  issuedToCustomerId: z.string().uuid().optional(),
});
export type GiftVoucherInput = z.infer<typeof giftVoucherInput>;

export async function getGiftVoucher(tenantId: string, voucherId: string) {
  return db.query.giftVouchers.findFirst({
    where: and(eq(giftVouchers.id, voucherId), eq(giftVouchers.tenantId, tenantId)),
  });
}

export async function listGiftVouchers(tenantId: string) {
  return db.query.giftVouchers.findMany({
    where: eq(giftVouchers.tenantId, tenantId),
    orderBy: desc(giftVouchers.createdAt),
    with: { issuedToCustomer: true },
  });
}

export async function issueGiftVoucher(tenantId: string, userId: string, input: GiftVoucherInput) {
  const existing = await db.query.giftVouchers.findFirst({
    where: and(eq(giftVouchers.tenantId, tenantId), eq(giftVouchers.code, input.code)),
  });
  if (existing) throw new Error(`Voucher code "${input.code}" is already in use`);

  return db.transaction(async (tx) => {
    const [voucher] = await tx
      .insert(giftVouchers)
      .values({
        tenantId,
        branchId: input.branchId,
        code: input.code,
        initialAmount: input.amount.toString(),
        balance: input.amount.toString(),
        issuedToCustomerId: input.issuedToCustomerId,
        issuedPaymentMethod: input.method,
      })
      .returning();
    if (!voucher) throw new Error("Failed to issue gift voucher");

    await postGiftVoucherIssueJournal(
      tx,
      { tenantId, branchId: input.branchId, userId },
      { voucherId: voucher.id, issueDate: new Date().toISOString().slice(0, 10), amount: input.amount, method: input.method },
    );

    return voucher;
  });
}

/**
 * Redeems a voucher by its code as a POS/invoice tender — distinct from the
 * standalone `redeemGiftVoucher` (which is a manual balance adjustment with
 * no GL impact, for usage already reconciled elsewhere). Runs inside the
 * caller's transaction so a failed sale rolls the redemption back too.
 */
export async function redeemGiftVoucherForPayment(tx: DbTx, tenantId: string, code: string, amount: number) {
  if (!(amount > 0)) throw new Error("Redemption amount must be greater than zero");

  const voucher = await tx.query.giftVouchers.findFirst({
    where: and(eq(giftVouchers.tenantId, tenantId), eq(giftVouchers.code, code)),
  });
  if (!voucher) throw new Error(`Gift voucher "${code}" not found`);
  if (voucher.status !== "active") throw new Error(`Gift voucher "${code}" is no longer active`);

  const balance = Number(voucher.balance);
  if (amount > balance + 0.0001) throw new Error(`Gift voucher "${code}" only has ${balance.toFixed(2)} remaining`);

  const newBalance = Math.max(0, balance - amount);
  const [updated] = await tx
    .update(giftVouchers)
    .set({ balance: newBalance.toString(), status: newBalance <= 0.0001 ? "redeemed" : "active", updatedAt: new Date() })
    .where(eq(giftVouchers.id, voucher.id))
    .returning();
  return updated;
}

export async function redeemGiftVoucher(tenantId: string, voucherId: string, amount: number) {
  if (!(amount > 0)) throw new Error("Redemption amount must be greater than zero");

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
