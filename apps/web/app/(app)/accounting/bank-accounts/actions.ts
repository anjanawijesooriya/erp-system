"use server";

import { revalidatePath } from "next/cache";
import { bankAccountInput, createBankAccount, setBankAccountActive } from "@erp/core/accounting";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createBankAccountAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.ACCOUNT_MANAGE);

  const parsed = bankAccountInput.safeParse({
    accountType: formData.get("accountType") || undefined,
    name: formData.get("name"),
    bankName: formData.get("bankName") || undefined,
    branchName: formData.get("branchName") || undefined,
    accountNumber: formData.get("accountNumber") || undefined,
    openingBalance: formData.get("openingBalance") || undefined,
    branchId: formData.get("branchId") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createBankAccount(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create bank account" };
  }

  revalidatePath("/accounting/bank-accounts");
  revalidatePath("/accounting/bank-reconciliation");
  return {};
}

export async function setBankAccountActiveAction(bankAccountId: string, isActive: boolean): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.ACCOUNT_MANAGE);

  try {
    await setBankAccountActive(tenantId, bankAccountId, isActive);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update bank account" };
  }

  revalidatePath("/accounting/bank-accounts");
  revalidatePath("/accounting/bank-reconciliation");
  return {};
}
