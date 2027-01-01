import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants, users } from "@erp/db/schema";
import { getEffectiveStatus, getEnabledFeatures, getSubscription, isAccessLocked } from "@erp/core/plans";
import { listBranches } from "@erp/core/tenants";
import { getUserAccessibleBranchIds } from "@erp/core/rbac";
import { getPlatformSettings } from "@erp/core/platform-admin";
import { requireSession } from "@/lib/session";
import { getActiveBranch } from "@/lib/active-branch";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { MobileNavProvider } from "@/components/mobile-nav";
import { ImpersonationBanner } from "@/components/impersonation-banner";
import { TrialLockedScreen } from "@/components/trial-locked-screen";
import { AccessLockedScreen } from "@/components/access-locked-screen";

/**
 * Shared chrome for every authenticated, tenant-scoped page — sidebar +
 * topbar rendered once here instead of each of the ~40 pages under this
 * route group repeating its own `<AppNav />`. Pages keep their own inner
 * `<main>` wrapper for page-specific width/padding; this layout only owns
 * the persistent nav and the scrollable content region around it.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { tenantId, userId, email, impersonatedByAdminId } = await requireSession();
  const [tenant, enabledFeatures, allBranches, accessibleBranchIds, activeBranch, user, subscription, platformSettings] = await Promise.all([
    db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
    getEnabledFeatures(tenantId),
    listBranches(tenantId),
    getUserAccessibleBranchIds(userId),
    getActiveBranch(tenantId),
    db.query.users.findFirst({ where: eq(users.id, userId), columns: { image: true } }),
    getSubscription(tenantId),
    getPlatformSettings(),
  ]);

  // A platform admin "viewing as" the tenant is signed in with no userRoles
  // rows at all, which would read as "restricted to zero branches" — give
  // that session the unfiltered list instead of an empty switcher.
  const branches = impersonatedByAdminId || accessibleBranchIds === null
    ? allBranches
    : allBranches.filter((b) => accessibleBranchIds.includes(b.id));

  // A platform admin "viewing as" the tenant still needs to see the real app
  // to help them — every lock/maintenance screen below only applies to the
  // tenant's own users, never to an impersonated admin session.
  if (!impersonatedByAdminId) {
    if (platformSettings.maintenanceMode) {
      return (
        <AccessLockedScreen
          tenantName={tenant?.name ?? "your shop"}
          variant="maintenance"
          detail={platformSettings.maintenanceMessage}
          until={platformSettings.maintenanceUntil}
        />
      );
    }
    if (tenant?.maintenanceMode) {
      return (
        <AccessLockedScreen
          tenantName={tenant.name}
          variant="maintenance"
          detail={tenant.maintenanceMessage}
          until={tenant.maintenanceUntil}
        />
      );
    }
    if (tenant && !tenant.isActive) {
      return <AccessLockedScreen tenantName={tenant.name} variant="admin_locked" detail={tenant.lockedReason} />;
    }
  }

  const effectiveStatus = getEffectiveStatus(subscription);
  if (!impersonatedByAdminId && isAccessLocked(effectiveStatus)) {
    return <TrialLockedScreen tenantName={tenant?.name ?? "your shop"} reason={effectiveStatus} />;
  }

  return (
    <MobileNavProvider>
      <div className="flex h-screen flex-col overflow-hidden bg-slate-50 print:block print:h-auto print:overflow-visible print:bg-white">
        <ImpersonationBanner />
        <div className="flex min-h-0 flex-1 overflow-hidden print:block print:overflow-visible">
          <Sidebar enabledFeatures={[...enabledFeatures]} />
          <div className="flex min-w-0 flex-1 flex-col print:block">
            <Topbar
              tenantName={tenant?.name ?? "Unknown shop"}
              email={email}
              avatarUrl={user?.image ?? null}
              branches={branches.map((b) => ({ id: b.id, name: b.name, address: b.address, isHeadOffice: b.isHeadOffice }))}
              activeBranchId={activeBranch?.id ?? null}
            />
            <div className="flex-1 overflow-y-auto print:overflow-visible">{children}</div>
          </div>
        </div>
      </div>
    </MobileNavProvider>
  );
}
