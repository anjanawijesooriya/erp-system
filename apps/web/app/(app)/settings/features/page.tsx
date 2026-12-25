import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";
import { getEnabledFeatures, TENANT_FEATURE_KEYS, TENANT_FEATURE_META } from "@erp/core/plans";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card } from "@erp/ui/card";
import { PackageIcon } from "@/components/icons";
import { requireSession } from "@/lib/session";
import { FeatureToggleList } from "./feature-toggle-list";

export default async function TenantFeaturesPage() {
  const { tenantId, userId } = await requireSession();
  const [enabled, canManage, tenant] = await Promise.all([
    getEnabledFeatures(tenantId),
    can(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE),
    db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
  ]);

  return (
    <main className="mx-auto max-w-3xl p-8">
      <PageHeader
        title="Modules"
        description="Turn on the optional modules your business actually uses. Everything else stays out of the way."
        icon={<PackageIcon className="h-5 w-5" />}
      />

      {!canManage ? (
        <p className="text-sm text-slate-500">You don&apos;t have permission to change modules.</p>
      ) : (
        <Card className="divide-y divide-slate-100 p-0">
          <FeatureToggleList
            businessType={tenant?.businessType ?? null}
            items={TENANT_FEATURE_KEYS.map((key) => ({
              key,
              ...TENANT_FEATURE_META[key],
              enabled: enabled.has(key),
            }))}
          />
        </Card>
      )}
    </main>
  );
}
