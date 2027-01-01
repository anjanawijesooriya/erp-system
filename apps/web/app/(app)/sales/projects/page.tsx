import { listCostingProjectsWithActuals } from "@erp/core/sales";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { hasFeature } from "@erp/core/plans";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getCustomerOptions } from "@/lib/party-options";
import { ClipboardIcon } from "@/components/icons";
import { ProjectsClient } from "./projects-client";

export default async function ProjectsPage() {
  const { tenantId, userId } = await requireSession();
  const enabled = await hasFeature(tenantId, "project_costing");

  return (
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Projects"
        description="Tag invoices and expenses with a project for job-costing reports."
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
        <ProjectsBody tenantId={tenantId} userId={userId} />
      )}
    </main>
  );
}

async function ProjectsBody({ tenantId, userId }: { tenantId: string; userId: string }) {
  const [projects, customers, canManage] = await Promise.all([
    listCostingProjectsWithActuals(tenantId),
    getCustomerOptions(tenantId),
    can(userId, PERMISSIONS.PROJECT_MANAGE),
  ]);

  return <ProjectsClient projects={projects} customers={customers} canManage={canManage} />;
}
