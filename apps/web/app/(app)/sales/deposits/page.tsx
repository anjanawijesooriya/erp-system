import { listReturnableDeposits } from "@erp/core/sales";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { getBranchOptions } from "@/lib/branch-options";
import { getCustomerOptions } from "@/lib/party-options";
import { WalletIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { DepositsClient } from "./deposits-client";

export default async function ReturnableDepositsPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "returnable_deposits");

  return (
    <main className="mx-auto max-w-4xl p-8 print:max-w-none">
      <div className="print:hidden">
        <PageHeader
          title="Returnable deposits"
          description="Security deposits held against returnable items (gas cylinders, crates, bottles)."
          icon={<WalletIcon className="h-5 w-5" />}
        />
      </div>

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
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const [deposits, customers, branches, canManage] = await Promise.all([
    listReturnableDeposits(tenantId, branchId),
    getCustomerOptions(tenantId),
    getBranchOptions(tenantId, branchIds),
    can(userId, PERMISSIONS.DEPOSIT_MANAGE),
  ]);

  return (
    <>
      <ReportPrintHeader title="Returnable Item Deposit Report" />
      {deposits.length > 0 && (
        <ReportExportBar
          filename="returnable-deposits-report"
          headers={["Customer", "Item", "Qty", "Deposit amount", "Status", "Issued", "Returned"]}
          rows={deposits.map((d) => [
            d.customer.name,
            d.itemName,
            Number(d.quantity),
            Number(d.depositAmount),
            d.status,
            d.issuedAt instanceof Date ? d.issuedAt.toISOString().slice(0, 10) : String(d.issuedAt).slice(0, 10),
            d.returnedAt ? (d.returnedAt instanceof Date ? d.returnedAt.toISOString().slice(0, 10) : String(d.returnedAt).slice(0, 10)) : "",
          ])}
        />
      )}
      <DepositsClient deposits={deposits} customers={customers} branches={branches} canManage={canManage} />
      <ReportPrintFooter />
    </>
  );
}
