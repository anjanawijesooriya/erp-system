"use server";

import { revalidatePath } from "next/cache";
import { giftVoucherInput, issueGiftVoucher, redeemGiftVoucher } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function issueGiftVoucherAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "gift_vouchers");
  await assertCan(userId, PERMISSIONS.GIFT_VOUCHER_MANAGE);

  const parsed = giftVoucherInput.safeParse({
    code: formData.get("code"),
    amount: formData.get("amount"),
    branchId: formData.get("branchId"),
    method: formData.get("method"),
    issuedToCustomerId: formData.get("issuedToCustomerId") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await issueGiftVoucher(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to issue voucher" };
  }

  revalidatePath("/sales/gift-vouchers");
  return {};
}

export async function redeemGiftVoucherAction(voucherId: string, amount: number): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "gift_vouchers");
  await assertCan(userId, PERMISSIONS.GIFT_VOUCHER_MANAGE);

  try {
    await redeemGiftVoucher(tenantId, voucherId, amount);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to redeem voucher" };
  }

  revalidatePath("/sales/gift-vouchers");
  return {};
}
