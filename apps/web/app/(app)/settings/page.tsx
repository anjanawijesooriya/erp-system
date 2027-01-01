import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { getEffectiveStatus, getSubscription } from "@erp/core/plans";
import { PageHeader, Card } from "@erp/ui/card";
import { Badge, toneForStatus } from "@erp/ui/badge";
import { requireSession } from "@/lib/session";
import { SettingsForm } from "./settings-form";
import {
  CogIcon,
  ReceiptIcon,
  UsersIcon,
  BuildingIcon,
  WalletIcon,
  PackageIcon,
  LockIcon,
  TruckIcon,
} from "@/components/icons";

export default async function SettingsPage() {
  const { tenantId, userId } = await requireSession();
  const [tenant, canManage, canManageUsers, subscription] = await Promise.all([
    db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) }),
    can(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE),
    can(userId, PERMISSIONS.USER_MANAGE),
    getSubscription(tenantId),
  ]);

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Settings"
        description="Manage your business profile, documents, and who has access."
        icon={<CogIcon className="h-5 w-5" />}
      />

      {!canManage ? (
        <p className="text-sm text-slate-500">You don&apos;t have permission to change settings.</p>
      ) : (
        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-3.5">
            <span className="border-l-[3px] border-brand-700 pl-2.5 text-xs font-bold uppercase tracking-wide text-slate-400">
              Business profile
            </span>
            <Card className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div>
                <div className="mb-1 flex items-center gap-2 font-medium text-slate-900">
                  <span>Plan</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    {subscription?.billingCycle === "lifetime" ? "Lifetime" : "Monthly"}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <span>{subscription?.plan ? subscription.plan.toUpperCase() : "POS"}</span>
                  <Badge tone={toneForStatus(getEffectiveStatus(subscription))}>
                    {getEffectiveStatus(subscription).replace("_", " ")}
                  </Badge>
                </div>
              </div>
              <Link
                href="/settings/plan"
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                View plan &amp; limits
              </Link>
            </Card>
            <SettingsForm
              currentPhone={tenant?.ownerPhone ?? null}
              dailySummaryEmailEnabled={tenant?.dailySummaryEmailEnabled ?? true}
              dailySummaryEmail={tenant?.dailySummaryEmail ?? null}
            />
          </section>

          <section className="flex flex-col gap-3.5">
            <span className="border-l-[3px] border-warning-600 pl-2.5 text-xs font-bold uppercase tracking-wide text-slate-400">
              Documents &amp; workspace
            </span>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SettingsCard
                icon={<ReceiptIcon className="h-5 w-5" />}
                iconBg="bg-info-50"
                iconText="text-info-700"
                title="Invoice branding"
                description="Logo, accent color, and letterhead details applied to every printed sales invoice."
                href="/settings/invoice-branding"
              />
              <SettingsCard
                icon={<BuildingIcon className="h-5 w-5" />}
                iconBg="bg-success-50"
                iconText="text-success-700"
                title="Warehouses & branches"
                description="Physical locations stock is held at and where sales are recorded."
                href="/warehouses"
              />
              {canManageUsers && (
                <SettingsCard
                  icon={<UsersIcon className="h-5 w-5" />}
                  iconBg="bg-brand-50"
                  iconText="text-brand-700"
                  title="Staff & roles"
                  description="Who can sign in, which branches they can access, and what they're allowed to do."
                  href="/users"
                />
              )}
              <SettingsCard
                icon={<WalletIcon className="h-5 w-5" />}
                iconBg="bg-warning-50"
                iconText="text-warning-700"
                title="Linked accountants"
                description="External accountants with read-only access to your books."
                href="/settings/accountants"
              />
              <SettingsCard
                icon={<PackageIcon className="h-5 w-5" />}
                iconBg="bg-info-50"
                iconText="text-info-700"
                title="Modules"
                description="Turn optional modules on or off — service jobs, appointments, loyalty, and more."
                href="/settings/features"
              />
              <SettingsCard
                icon={<PackageIcon className="h-5 w-5" />}
                iconBg="bg-violet-50"
                iconText="text-violet-700"
                title="Custom fields"
                description="Add extra fields to a module so it fits your business — vehicle details, device info, and more."
                href="/settings/custom-fields"
              />
              <SettingsCard
                icon={<PackageIcon className="h-5 w-5" />}
                iconBg="bg-danger-50"
                iconText="text-danger-700"
                title="Recycle bin"
                description="Restore a deleted customer, supplier, or product — nothing is ever permanently removed."
                href="/settings/recycle-bin"
              />
              <SettingsCard
                icon={<PackageIcon className="h-5 w-5" />}
                iconBg="bg-sky-50"
                iconText="text-sky-700"
                title="Inventory valuation"
                description="Choose how stock value on hand is costed — weighted average or latest cost."
                href="/settings/inventory-valuation"
              />
              <SettingsCard
                icon={<CogIcon className="h-5 w-5" />}
                iconBg="bg-violet-50"
                iconText="text-violet-700"
                title="Dashboard"
                description="Choose which widgets show on your dashboard and in what order."
                href="/settings/dashboard"
              />
              <SettingsCard
                icon={<LockIcon className="h-5 w-5" />}
                iconBg="bg-slate-100"
                iconText="text-slate-700"
                title="Change password"
                description="Update the password you sign in with."
                href="/settings/password"
              />
              <SettingsCard
                icon={<TruckIcon className="h-5 w-5" />}
                iconBg="bg-amber-50"
                iconText="text-amber-700"
                title="Courier integrations"
                description="Connect Fardar Express, Koombiyo, or DHL for cash-on-delivery shipments."
                href="/settings/courier-integrations"
              />
            </div>
          </section>

          <section className="flex flex-col gap-3.5">
            <span className="border-l-[3px] border-success-600 pl-2.5 text-xs font-bold uppercase tracking-wide text-slate-400">
              Data
            </span>
            <Card className="p-4 text-sm">
              <div className="mb-1 font-medium text-slate-900">Export your data</div>
              <p className="mb-3 text-slate-600">
                Download a JSON snapshot of your tenant&apos;s master data and transaction headlines.
              </p>
              <a
                href="/api/export-data"
                className="inline-block rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Download export
              </a>
            </Card>
          </section>
        </div>
      )}
    </main>
  );
}

function SettingsCard({
  icon,
  iconBg,
  iconText,
  title,
  description,
  href,
}: {
  icon: React.ReactNode;
  iconBg: string;
  iconText: string;
  title: string;
  description: string;
  href: string;
}) {
  return (
    <Card className="flex flex-col gap-3.5 p-5">
      <span className={`flex h-10 w-10 items-center justify-center rounded-[10px] ${iconBg} ${iconText}`}>{icon}</span>
      <div>
        <h3 className="text-[15px] font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{description}</p>
      </div>
      <Link
        href={href}
        className="mt-1 flex h-10 items-center justify-center gap-1.5 rounded-lg bg-brand-700 text-sm font-semibold text-white transition-colors hover:bg-brand-800"
      >
        Manage settings →
      </Link>
    </Card>
  );
}
