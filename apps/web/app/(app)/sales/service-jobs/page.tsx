import { listServiceJobs } from "@erp/core/sales";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { listCustomFieldDefinitions } from "@erp/core/custom-fields";
import { listTenantUsers } from "@erp/core/tenants";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getCustomerOptions } from "@/lib/party-options";
import { getVariantOptions } from "@/lib/product-options";
import { CogIcon } from "@/components/icons";
import { ServiceJobsClient } from "./service-jobs-client";

export default async function ServiceJobsPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "service_jobs");

  return (
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Service jobs"
        description="Repair/service job tickets — equipment intake through completion."
        icon={<CogIcon className="h-5 w-5" />}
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
        <ServiceJobsBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function ServiceJobsBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const [jobs, customers, canManage, customFields, variants, staff] = await Promise.all([
    listServiceJobs(tenantId),
    getCustomerOptions(tenantId),
    can(userId, PERMISSIONS.SERVICE_JOB_MANAGE),
    listCustomFieldDefinitions(tenantId, "service_job"),
    getVariantOptions(tenantId),
    listTenantUsers(tenantId),
  ]);

  return (
    <ServiceJobsClient
      jobs={jobs}
      customers={customers}
      canManage={canManage}
      customFields={customFields}
      variants={variants}
      technicians={staff.map((s) => ({ id: s.id, label: s.name }))}
    />
  );
}
