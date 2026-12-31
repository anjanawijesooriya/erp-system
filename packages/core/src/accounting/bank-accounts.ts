import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { bankAccounts, ledgerAccounts } from "@erp/db/schema";

/**
 * `visibleToBranchId`, when given, returns an account only if it's shared
 * (no `branchId` — usable by every branch) or dedicated to that branch —
 * the same "shared vs. dedicated" rule warehouses use. Omit it to see
 * every account tenant-wide (e.g. Settings → Bank accounts).
 */
export async function listBankAccounts(tenantId: string, visibleToBranchId?: string) {
  const accounts = await db.query.bankAccounts.findMany({
    where: eq(bankAccounts.tenantId, tenantId),
    orderBy: (b, { asc }) => [asc(b.name)],
    with: { ledgerAccount: true, branch: true },
  });
  if (!visibleToBranchId) return accounts;
  return accounts.filter((a) => !a.branchId || a.branchId === visibleToBranchId);
}

export async function getBankAccount(tenantId: string, bankAccountId: string) {
  return db.query.bankAccounts.findFirst({
    where: and(eq(bankAccounts.id, bankAccountId), eq(bankAccounts.tenantId, tenantId)),
  });
}

export const bankAccountInput = z.object({
  accountType: z.enum(["bank", "cash"]).default("bank"),
  name: z.string().min(1).max(200),
  bankName: z.string().max(200).optional(),
  branchName: z.string().max(200).optional(),
  accountNumber: z.string().max(64).optional(),
  openingBalance: z.coerce.number().default(0),
  /** The tenant's own branch this account is dedicated to — distinct from `branchName` (the bank's own branch, e.g. "Commercial Bank - Colombo"). Omit for a shared account usable by every branch. */
  branchId: z.string().uuid().optional(),
});
export type BankAccountInput = z.infer<typeof bankAccountInput>;

/**
 * Creates a bank/cash account along with the ledger (GL) account it posts
 * to — a sub-account of the seeded "Bank" (1010) or "Cash in Hand" (1000)
 * system account, numbered 1010.1, 1010.2, ... so it rolls up under the
 * same parent for trial balance / balance sheet purposes without touching
 * the fixed codes auto-posting (sales/supplier payments) already targets.
 */
export async function createBankAccount(tenantId: string, input: BankAccountInput) {
  return db.transaction(async (tx) => {
    const parentCode = input.accountType === "cash" ? "1000" : "1010";
    const parent = await tx.query.ledgerAccounts.findFirst({
      where: and(eq(ledgerAccounts.tenantId, tenantId), eq(ledgerAccounts.code, parentCode)),
    });
    if (!parent) throw new Error(`Chart of accounts is missing the ${parentCode} system account`);

    const siblings = await tx.query.ledgerAccounts.findMany({
      where: and(eq(ledgerAccounts.tenantId, tenantId), eq(ledgerAccounts.parentAccountId, parent.id)),
    });
    const nextSeq = siblings.length + 1;
    const code = `${parentCode}.${nextSeq}`;

    const [ledgerAccount] = await tx
      .insert(ledgerAccounts)
      .values({ tenantId, code, name: input.name, type: "asset", parentAccountId: parent.id })
      .returning();
    if (!ledgerAccount) throw new Error("Failed to create ledger account");

    const [bankAccount] = await tx
      .insert(bankAccounts)
      .values({
        tenantId,
        ledgerAccountId: ledgerAccount.id,
        branchId: input.branchId,
        accountType: input.accountType,
        name: input.name,
        bankName: input.bankName,
        branchName: input.branchName,
        accountNumber: input.accountNumber,
        openingBalance: input.openingBalance.toString(),
      })
      .returning();
    if (!bankAccount) throw new Error("Failed to create bank account");

    return bankAccount;
  });
}

export async function setBankAccountActive(tenantId: string, bankAccountId: string, isActive: boolean) {
  const [row] = await db
    .update(bankAccounts)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(bankAccounts.id, bankAccountId), eq(bankAccounts.tenantId, tenantId)))
    .returning();
  if (!row) throw new Error("Bank account not found");
  return row;
}
