import Link from "next/link";
import {
  effectiveTrialEndsAt,
  getEffectiveStatus,
  getPlanTier,
  getSubscription,
  PLAN_TIERS,
  type ModuleKey,
  type PlanTier,
} from "@erp/core/plans";
import { listBranches, listTenantUsers } from "@erp/core/tenants";
import { listProducts } from "@erp/core/catalog";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { BillingBanner } from "@/components/billing-banner";
import { CreditCardIcon, CheckIcon } from "@/components/icons";

const MODULE_LABELS: Record<ModuleKey, string> = {
  sales: "Sales & invoicing",
  pos: "Point of sale",
  inventory: "Inventory",
  purchasing: "Purchasing",
  accounting: "Accounting",
  payroll: "HR & payroll",
  manufacturing: "Manufacturing",
  ecommerce: "E-commerce",
  accountant_portal: "Accountant portal",
};

const ALL_MODULES = Object.keys(MODULE_LABELS) as ModuleKey[];
const TIER_ORDER: PlanTier[] = ["pos", "business", "erp"];

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  trialing: "Trialing",
  past_due: "Past due",
  canceled: "Canceled",
  expired: "Expired",
  maintenance_due: "Maintenance due",
  maintenance_overdue: "Maintenance overdue",
};

function formatLimit(value: number) {
  return value === Infinity ? "Unlimited" : value.toLocaleString();
}

function UsageBar({ label, current, limit }: { label: string; current: number; limit: number }) {
  const uncapped = limit === Infinity;
  const pct = uncapped ? 0 : Math.min(100, Math.round((current / limit) * 100));
  const atLimit = !uncapped && current >= limit;

  return (
    <Card className="p-4">
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-sm font-medium text-slate-900">{label}</span>
        <span className={`text-sm ${atLimit ? "font-semibold text-danger-600" : "text-slate-500"}`}>
          {current.toLocaleString()} / {formatLimit(limit)}
        </span>
      </div>
      {!uncapped && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full ${atLimit ? "bg-danger-500" : "bg-brand-600"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
      {atLimit && (
        <p className="mt-1.5 text-xs text-danger-600">Limit reached — upgrade the plan to add more.</p>
      )}
    </Card>
  );
}

export default async function PlanPage() {
  const { tenantId, userId } = await requireSession();
  const [subscription, currentTier, canManage, branches, users, products] = await Promise.all([
    getSubscription(tenantId),
    getPlanTier(tenantId),
    can(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE),
    listBranches(tenantId),
    listTenantUsers(tenantId),
    listProducts(tenantId),
  ]);

  const currentDef = PLAN_TIERS[currentTier];
  const effectiveStatus = getEffectiveStatus(subscription);

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader
        title="Plan & limits"
        description="What your current plan includes, how close you are to its limits, and what the other tiers unlock."
        icon={<CreditCardIcon className="h-5 w-5" />}
      />

      {!canManage ? (
        <p className="text-sm text-slate-500">You don&apos;t have permission to view plan details.</p>
      ) : (
        <div className="flex flex-col gap-8">
          <BillingBanner showPlanLink={false} />

          <section className="flex flex-col gap-3.5">
            <span className="border-l-[3px] border-brand-700 pl-2.5 text-xs font-bold uppercase tracking-wide text-slate-400">
              Current plan
            </span>
            <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold text-slate-900">{currentDef.name} plan</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    {subscription?.billingCycle === "lifetime" ? "Lifetime purchase" : "Monthly subscription"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  Status: {STATUS_LABEL[effectiveStatus] ?? effectiveStatus} · {currentDef.modules.length} of{" "}
                  {ALL_MODULES.length} modules included
                </p>
                {subscription && (effectiveStatus === "trialing" || effectiveStatus === "trial_expired") ? (
                  <p className="mt-1 text-sm text-slate-600">
                    {effectiveStatus === "trial_expired" ? (
                      <>
                        Trial ended{" "}
                        <span className="font-medium text-slate-900">
                          {effectiveTrialEndsAt(subscription).toLocaleDateString()}
                        </span>
                        . Contact your platform admin to activate a paid plan.
                      </>
                    ) : (
                      <>
                        Free trial — ends{" "}
                        <span className="font-medium text-slate-900">
                          {effectiveTrialEndsAt(subscription).toLocaleDateString()}
                        </span>
                        . Contact your platform admin before then to keep access.
                      </>
                    )}
                  </p>
                ) : (
                  subscription && (
                  <p className="mt-1 text-sm text-slate-600">
                    {subscription.billingCycle === "lifetime"
                      ? "Purchased once, yours for good — "
                      : "Renews monthly — "}
                    {subscription.currentPeriodEnd ? (
                      <>
                        {subscription.billingCycle === "lifetime" ? "next maintenance fee due " : "next renewal due "}
                        <span className="font-medium text-slate-900">
                          {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
                        </span>
                        {subscription.billingCycle === "lifetime" &&
                          ` (free support for the first year, then billed yearly)`}
                      </>
                    ) : subscription.billingCycle === "lifetime" ? (
                      "first year of support is free, no maintenance fee set yet"
                    ) : (
                      "no renewal date set yet"
                    )}
                  </p>
                  )
                )}
              </div>
              <Link
                href="/settings"
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Back to Settings
              </Link>
            </Card>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <UsageBar label="Branches" current={branches.length} limit={currentDef.limits.maxBranches} />
              <UsageBar label="Users" current={users.length} limit={currentDef.limits.maxUsers} />
              <UsageBar label="Products" current={products.length} limit={currentDef.limits.maxProducts} />
            </div>
          </section>

          <section className="flex flex-col gap-3.5">
            <span className="border-l-[3px] border-warning-600 pl-2.5 text-xs font-bold uppercase tracking-wide text-slate-400">
              Compare plans
            </span>
            <Card className="overflow-x-auto p-0">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="px-4 py-3 text-left font-medium text-slate-500">Feature</th>
                    {TIER_ORDER.map((tier) => (
                      <th
                        key={tier}
                        className={`px-4 py-3 text-left font-semibold ${
                          tier === currentTier
                            ? "bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300"
                            : "text-slate-900"
                        }`}
                      >
                        {PLAN_TIERS[tier].name}
                        {tier === currentTier && (
                          <span className="ml-2 rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                            Current
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ALL_MODULES.map((moduleKey) => (
                    <tr key={moduleKey} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-2.5 text-slate-700">{MODULE_LABELS[moduleKey]}</td>
                      {TIER_ORDER.map((tier) => (
                        <td
                          key={tier}
                          className={`px-4 py-2.5 ${tier === currentTier ? "bg-brand-50/60 dark:bg-brand-950/40" : ""}`}
                        >
                          {PLAN_TIERS[tier].modules.includes(moduleKey) ? (
                            <CheckIcon className="h-4 w-4 text-success-600" />
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="border-t-2 border-slate-200 bg-slate-50/50 dark:bg-slate-900/50">
                    <td className="px-4 py-2.5 font-medium text-slate-700">Max branches</td>
                    {TIER_ORDER.map((tier) => (
                      <td key={tier} className={`px-4 py-2.5 ${tier === currentTier ? "bg-brand-50/60 dark:bg-brand-950/40" : ""}`}>
                        {formatLimit(PLAN_TIERS[tier].limits.maxBranches)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-slate-700">Max users</td>
                    {TIER_ORDER.map((tier) => (
                      <td key={tier} className={`px-4 py-2.5 ${tier === currentTier ? "bg-brand-50/60 dark:bg-brand-950/40" : ""}`}>
                        {formatLimit(PLAN_TIERS[tier].limits.maxUsers)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-slate-700">Max products</td>
                    {TIER_ORDER.map((tier) => (
                      <td key={tier} className={`px-4 py-2.5 ${tier === currentTier ? "bg-brand-50/60 dark:bg-brand-950/40" : ""}`}>
                        {formatLimit(PLAN_TIERS[tier].limits.maxProducts)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </Card>
            <p className="text-xs text-slate-500">
              To change your plan, contact your account manager or have a platform admin update it — plan changes
              take effect immediately and never require a data migration.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
