import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants, users } from "@erp/db/schema";
import { getEffectiveStatus, getEnabledFeatures, getSubscription, isAccessLocked } from "@erp/core/plans";
import { listBranches } from "@erp/core/tenants";
import { requireSession } from "@/lib/session";
import { getActiveBranch } from "@/lib/active-branch";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { MobileNavProvider } from "@/components/mobile-nav";
import { ImpersonationBanner } from "@/components/impersonation-banner";
import { TrialLockedScreen } from "@/components/trial-locked-screen";

/**
 * Shared chrome for every authenticated, tenant-scoped page — sidebar +
 * topbar rendered once here instead of each of the ~40 pages under this
 * route group repeating its own `<AppNav />`. Pages keep their own inner
 * `<main>` wrapper for page-specific width/padding; this layout only owns
 * the persistent nav and the scrollable content region around it.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { tenantId, userId, email, impersonatedByAdminId } = await requireSession();
  const [tenant, enabledFeatures, branches, activeBranch, user, subscription] = await Promise.all([
    db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
    getEnabledFeatures(tenantId),
    listBranches(tenantId),
    getActiveBranch(tenantId),
    db.query.users.findFirst({ where: eq(users.id, userId), columns: { image: true } }),
    getSubscription(tenantId),
  ]);

  // A platform admin "viewing as" the tenant still needs to see the real app
  // to help them — the lock only applies to the tenant's own users.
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
