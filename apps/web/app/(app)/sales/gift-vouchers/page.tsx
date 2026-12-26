import { listGiftVouchers } from "@erp/core/sales";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getCustomerOptions } from "@/lib/party-options";
import { CreditCardIcon } from "@/components/icons";
import { GiftVouchersClient } from "./gift-vouchers-client";

export default async function GiftVouchersPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "gift_vouchers");

  return (
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Gift vouchers"
        description="Issue and redeem gift vouchers at POS and on invoices."
        icon={<CreditCardIcon className="h-5 w-5" />}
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
        <GiftVouchersBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function GiftVouchersBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const [vouchers, customers, canManage] = await Promise.all([
    listGiftVouchers(tenantId),
    getCustomerOptions(tenantId),
    can(userId, PERMISSIONS.GIFT_VOUCHER_MANAGE),
  ]);

  return <GiftVouchersClient vouchers={vouchers} customers={customers} canManage={canManage} />;
}
