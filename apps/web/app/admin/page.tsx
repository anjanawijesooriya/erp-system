import { getPlatformSettings, listTenantsWithUsage } from "@erp/core/platform-admin";
import { listAllIssues } from "@erp/core/pilot";
import { requireAdmin } from "@/lib/require-admin";
import { InternalShell, InternalTopbar } from "@/components/internal-topbar";
import { adminLogoutAction } from "./actions";
import { AdminDashboardClient } from "./admin-client";

export default async function AdminPage() {
  const admin = await requireAdmin();
  const [tenants, issues, platformSettings] = await Promise.all([
    listTenantsWithUsage(),
    listAllIssues(),
    getPlatformSettings(),
  ]);

  const tenantRows = tenants.map((t) => ({
    id: t.id,
    name: t.name,
    slug: t.slug,
    plan: t.plan,
    subscriptionStatus: t.subscriptionStatus,
    effectiveStatus: t.effectiveStatus,
    billingCycle: t.billingCycle,
    amount: t.amount,
    currency: t.currency,
    currentPeriodEnd: t.currentPeriodEnd instanceof Date ? t.currentPeriodEnd.toISOString() : t.currentPeriodEnd,
    trialEndsAt: t.trialEndsAt instanceof Date ? t.trialEndsAt.toISOString() : t.trialEndsAt,
    nextBillingDate: t.nextBillingDate instanceof Date ? t.nextBillingDate.toISOString() : t.nextBillingDate,
    branchCount: t.branchCount,
    userCount: t.userCount,
    productCount: t.productCount,
    signedUpAt: t.signedUpAt instanceof Date ? t.signedUpAt.toISOString() : String(t.signedUpAt),
    isActive: t.isActive,
    lockedReason: t.lockedReason,
    maintenanceMode: t.maintenanceMode,
    maintenanceMessage: t.maintenanceMessage,
    maintenanceUntil: t.maintenanceUntil instanceof Date ? t.maintenanceUntil.toISOString() : t.maintenanceUntil,
  }));

  const issueRows = issues.map((i) => ({
    id: i.id,
    tenantName: i.tenant?.name ?? "—",
    title: i.title,
    description: i.description,
    severity: i.severity,
    status: i.status,
    createdAt: i.createdAt instanceof Date ? i.createdAt.toISOString() : String(i.createdAt),
  }));

  return (
    <InternalShell>
      <InternalTopbar label="Platform admin" title="Nexora ERP" subtitle={`Signed in as ${admin.email}`} logoutAction={adminLogoutAction} />
      <AdminDashboardClient
        tenants={tenantRows}
        issues={issueRows}
        platformMaintenance={{
          maintenanceMode: platformSettings.maintenanceMode,
          maintenanceMessage: platformSettings.maintenanceMessage,
          maintenanceUntil:
            platformSettings.maintenanceUntil instanceof Date
              ? platformSettings.maintenanceUntil.toISOString()
              : platformSettings.maintenanceUntil,
        }}
      />
    </InternalShell>
  );
}
