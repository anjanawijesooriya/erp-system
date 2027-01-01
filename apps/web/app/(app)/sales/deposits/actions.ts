"use server";

import { revalidatePath } from "next/cache";
import { createReturnableDeposit, returnDeposit, returnableDepositInput, getReturnableDeposit } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createReturnableDepositAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "returnable_deposits");
  try {
    await assertCan(userId, PERMISSIONS.DEPOSIT_MANAGE, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const parsed = returnableDepositInput.safeParse({
    customerId: formData.get("customerId"),
    branchId: formData.get("branchId") || undefined,
    itemName: formData.get("itemName"),
    quantity: formData.get("quantity"),
    depositAmount: formData.get("depositAmount"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createReturnableDeposit(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create deposit" };
  }

  revalidatePath("/sales/deposits");
  return {};
}

export async function returnDepositAction(depositId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "returnable_deposits");

  const deposit = await getReturnableDeposit(tenantId, depositId);
  if (!deposit) return { error: "Deposit not found" };
  try {
    await assertCan(userId, PERMISSIONS.DEPOSIT_MANAGE, { branchId: deposit.branchId ?? undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await returnDeposit(tenantId, depositId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to return deposit" };
  }

  revalidatePath("/sales/deposits");
  return {};
}
