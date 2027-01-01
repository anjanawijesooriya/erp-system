import { listMultiOptionQuotes } from "@erp/core/sales";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getCustomerOptions } from "@/lib/party-options";
import { StoreIcon } from "@/components/icons";
import { MultiOptionQuotesClient } from "./multi-option-quotes-client";

export default async function MultiOptionQuotesPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "multi_option_quotes");

  return (
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Multi-option quotations"
        description="Offer a customer several priced package options within a single quotation."
        icon={<StoreIcon className="h-5 w-5" />}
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
        <MultiOptionQuotesBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function MultiOptionQuotesBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const [quotes, customers, canManage] = await Promise.all([
    listMultiOptionQuotes(tenantId),
    getCustomerOptions(tenantId),
    can(userId, PERMISSIONS.MULTI_OPTION_QUOTE_MANAGE),
  ]);

  return <MultiOptionQuotesClient quotes={quotes} customers={customers} canManage={canManage} />;
}
