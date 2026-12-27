import { listAccounts, getTrialBalance } from "@erp/core/accounting";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { AccessRestricted } from "@/components/access-restricted";
import { WalletIcon } from "@/components/icons";
import { BalanceSheetSummaryChart } from "@/components/charts";
import { AccountsClient } from "./accounts-client";

export default async function AccountsPage() {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.ACCOUNT_MANAGE))) return <AccessRestricted />;

  const [accounts, balances, canManage] = await Promise.all([
    listAccounts(tenantId),
    getTrialBalance(tenantId),
    can(userId, PERMISSIONS.ACCOUNT_MANAGE),
  ]);

  const balanceByCode = new Map(balances.map((b) => [b.accountCode, Number(b.balance)]));

  const rows = accounts.map((a) => ({
    id: a.id,
    code: a.code,
    name: a.name,
    type: a.type,
    isSystemAccount: a.isSystemAccount,
    balance: balanceByCode.get(a.code) ?? 0,
  }));

  const totalAssets = rows.filter((r) => r.type === "asset").reduce((sum, r) => sum + r.balance, 0);
  const totalLiabilities = rows.filter((r) => r.type === "liability").reduce((sum, r) => sum + r.balance, 0);
  const totalEquity = rows.filter((r) => r.type === "equity").reduce((sum, r) => sum + r.balance, 0);
  const unclosedNetIncome =
    rows.filter((r) => r.type === "income").reduce((sum, r) => sum + r.balance, 0) -
    rows.filter((r) => r.type === "expense").reduce((sum, r) => sum + r.balance, 0);

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Chart of accounts"
        description="The ledger accounts that record every transaction in the system."
        icon={<WalletIcon className="h-5 w-5" />}
      />

      <section className="mb-6">
        <h2 className="mb-2 text-sm font-semibold uppercase text-slate-500">Assets, liabilities &amp; equity</h2>
        <Card className="p-4">
          <BalanceSheetSummaryChart
            totalAssets={totalAssets}
            totalLiabilities={totalLiabilities}
            totalEquity={totalEquity + unclosedNetIncome}
          />
        </Card>
      </section>

      <AccountsClient accounts={rows} canManage={canManage} />
    </main>
  );
}
