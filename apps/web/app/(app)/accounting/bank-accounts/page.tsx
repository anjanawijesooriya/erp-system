import { listBankAccounts } from "@erp/core/accounting";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getBranchOptions } from "@/lib/branch-options";
import { AccessRestricted } from "@/components/access-restricted";
import { ModuleGate } from "@/components/module-gate";
import { BuildingIcon } from "@/components/icons";
import { BankAccountsClient } from "./bank-accounts-client";

export default async function BankAccountsPage() {
  const { tenantId, userId } = await requireSession();
  const branchIds = await getUserAccessibleBranchIds(userId);
  if (!(await can(userId, PERMISSIONS.ACCOUNT_MANAGE))) return <AccessRestricted />;

  const [allAccounts, branches, canManage] = await Promise.all([
    listBankAccounts(tenantId),
    getBranchOptions(tenantId, branchIds),
    can(userId, PERMISSIONS.ACCOUNT_MANAGE),
  ]);

  // ACCOUNT_MANAGE is also granted to Accountant, whose role can be scoped
  // to one branch - don't show every other branch's dedicated bank accounts.
  const accounts = branchIds ? allAccounts.filter((a) => !a.branchId || branchIds.includes(a.branchId)) : allAccounts;

  const rows = accounts.map((a) => ({
    id: a.id,
    accountType: a.accountType,
    name: a.name,
    bankName: a.bankName,
    branchName: a.branchName,
    accountNumber: a.accountNumber,
    openingBalance: a.openingBalance,
    isActive: a.isActive,
    ledgerAccountCode: a.ledgerAccount.code,
    dedicatedBranchName: a.branch?.name ?? null,
  }));

  return (
    <ModuleGate tenantId={tenantId} moduleKey="accounting">
      <main className="mx-auto max-w-4xl p-8">
        <PageHeader
          title="Bank accounts"
          description="Name your bank and cash accounts so reconciliation, cheques and payments can pick them instead of a chart-of-accounts code."
          icon={<BuildingIcon className="h-5 w-5" />}
        />

        <BankAccountsClient accounts={rows} branches={branches} canManage={canManage} />
      </main>
    </ModuleGate>
  );
}
