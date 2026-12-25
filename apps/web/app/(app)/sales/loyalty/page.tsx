import { listLoyaltyLedger } from "@erp/core/sales";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getCustomerOptions } from "@/lib/party-options";
import { WalletIcon } from "@/components/icons";
import { LoyaltyClient } from "./loyalty-client";

export default async function LoyaltyPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "loyalty_program");

  return (
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Loyalty program"
        description="Reward points customers earn on sales, redeemable against future purchases."
        icon={<WalletIcon className="h-5 w-5" />}
      />

      {!enabled ? (
        <p className="text-sm text-slate-500">
          This module isn&apos;t enabled for your business. Turn it on from{" "}
          <a href="/settings/features" className="font-medium text-brand-700 hover:underline">
            Settings → Modules
          </a>
          .
        </p>
      ) : (
        <LoyaltyBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function LoyaltyBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const [entries, customers, canManage] = await Promise.all([
    listLoyaltyLedger(tenantId),
    getCustomerOptions(tenantId),
    can(userId, PERMISSIONS.LOYALTY_MANAGE),
  ]);

  return <LoyaltyClient entries={entries} customers={customers} canManage={canManage} />;
}
