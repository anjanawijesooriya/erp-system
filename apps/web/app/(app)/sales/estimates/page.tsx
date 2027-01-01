import { listEstimates } from "@erp/core/sales";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { getBranchOptions } from "@/lib/branch-options";
import { getCustomerOptions } from "@/lib/party-options";
import { getVariantOptions } from "@/lib/product-options";
import { ReceiptIcon } from "@/components/icons";
import { EstimatesClient } from "./estimates-client";

export default async function EstimatesPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "estimates");

  return (
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Estimates"
        description="Pre-sales cost estimates, approved before converting into an invoice."
        icon={<ReceiptIcon className="h-5 w-5" />}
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
        <EstimatesBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function EstimatesBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const [estimates, customers, branches, variants, canManage, canConvert] = await Promise.all([
    listEstimates(tenantId, branchId),
    getCustomerOptions(tenantId),
    getBranchOptions(tenantId, branchIds),
    getVariantOptions(tenantId),
    can(userId, PERMISSIONS.ESTIMATE_MANAGE),
    can(userId, PERMISSIONS.SALES_INVOICE_CREATE),
  ]);

  return (
    <EstimatesClient
      estimates={estimates}
      customers={customers}
      branches={branches}
      variants={variants}
      canManage={canManage}
      canConvert={canConvert}
    />
  );
}
