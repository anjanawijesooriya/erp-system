import { listReturnableDeposits } from "@erp/core/sales";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getCustomerOptions } from "@/lib/party-options";
import { WalletIcon } from "@/components/icons";
import { DepositsClient } from "./deposits-client";

export default async function ReturnableDepositsPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "returnable_deposits");

  return (
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Returnable deposits"
        description="Security deposits held against returnable items (gas cylinders, crates, bottles)."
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
        <DepositsBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function DepositsBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const [deposits, customers, canManage] = await Promise.all([
    listReturnableDeposits(tenantId),
    getCustomerOptions(tenantId),
    can(userId, PERMISSIONS.DEPOSIT_MANAGE),
  ]);

  return <DepositsClient deposits={deposits} customers={customers} canManage={canManage} />;
}
