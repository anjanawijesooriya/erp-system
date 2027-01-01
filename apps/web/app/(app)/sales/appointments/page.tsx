import { listAppointments } from "@erp/core/sales";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { getBranchOptions } from "@/lib/branch-options";
import { getCustomerOptions, getSupplierOptions } from "@/lib/party-options";
import { ClipboardIcon } from "@/components/icons";
import { AppointmentsClient } from "./appointments-client";

export default async function AppointmentsPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "appointments");

  return (
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Appointments"
        description="A booking calendar for scheduling customer appointments."
        icon={<ClipboardIcon className="h-5 w-5" />}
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
        <AppointmentsBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function AppointmentsBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const [appointments, customers, suppliers, branches, canManage] = await Promise.all([
    listAppointments(tenantId, branchId),
    getCustomerOptions(tenantId),
    getSupplierOptions(tenantId),
    getBranchOptions(tenantId, branchIds),
    can(userId, PERMISSIONS.APPOINTMENT_MANAGE),
  ]);

  return (
    <AppointmentsClient appointments={appointments} customers={customers} suppliers={suppliers} branches={branches} canManage={canManage} />
  );
}
