import { listServiceJobs } from "@erp/core/sales";
import { PERMISSIONS, can, getUserAccessibleBranchIds } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { listCustomFieldDefinitions } from "@erp/core/custom-fields";
import { listTenantUsers } from "@erp/core/tenants";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { getBranchOptions } from "@/lib/branch-options";
import { getCustomerOptions } from "@/lib/party-options";
import { getVariantOptions } from "@/lib/product-options";
import { CogIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { ServiceJobsClient } from "./service-jobs-client";

export default async function ServiceJobsPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "service_jobs");

  return (
    <main className="mx-auto max-w-4xl p-8 print:max-w-none">
      <div className="print:hidden">
        <PageHeader
          title="Service jobs"
          description="Repair/service job tickets — equipment intake through completion."
          icon={<CogIcon className="h-5 w-5" />}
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
        <ServiceJobsBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function ServiceJobsBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const branchIds = await getUserAccessibleBranchIds(userId);
  const branchId = await getActiveBranchFilter(tenantId);
  const [jobs, customers, branches, canManage, customFields, variants, staff] = await Promise.all([
    listServiceJobs(tenantId, branchId),
    getCustomerOptions(tenantId),
    getBranchOptions(tenantId, branchIds),
    can(userId, PERMISSIONS.SERVICE_JOB_MANAGE),
    listCustomFieldDefinitions(tenantId, "service_job"),
    getVariantOptions(tenantId),
    listTenantUsers(tenantId),
  ]);

  return (
    <>
      <ReportPrintHeader title="Service Jobs Report" />
      {jobs.length > 0 && (
        <ReportExportBar
          filename="service-jobs-report"
          headers={["Ref", "Date", "Customer", "Item", "Status", "Total charge"]}
          rows={jobs.map((j) => [
            j.id.slice(0, 8),
            j.createdAt instanceof Date ? j.createdAt.toISOString().slice(0, 10) : String(j.createdAt).slice(0, 10),
            j.customer.name,
            j.itemDescription,
            j.status,
            j.lines.reduce((sum, l) => sum + Number(l.qty) * Number(l.unitPrice), 0),
          ])}
        />
      )}
      <ServiceJobsClient
        jobs={jobs}
        customers={customers}
        branches={branches}
        canManage={canManage}
        customFields={customFields}
        variants={variants}
        technicians={staff.map((s) => ({ id: s.id, label: s.name }))}
      />
      <ReportPrintFooter />
    </>
  );
}
