import Link from "next/link";
import {
  effectiveTrialEndsAt,
  getEffectiveStatus,
  getPlanTier,
  getSubscription,
  LIFETIME_MAINTENANCE_GRACE_DAYS,
  PLAN_TIERS,
  type PlanTier,
} from "@erp/core/plans";
import { Card } from "@erp/ui/card";
import { requireSession } from "@/lib/session";

/**
 * Self-contained so it can be dropped into any page (dashboard, settings,
 * plan) without each one re-deriving billing state — shows nothing once the
 * subscription is in good standing.
 */
export async function BillingBanner({ showPlanLink = true }: { showPlanLink?: boolean } = {}) {
  const { tenantId } = await requireSession();
  const [subscription, currentTier] = await Promise.all([getSubscription(tenantId), getPlanTier(tenantId)]);

  const effectiveStatus = getEffectiveStatus(subscription);
  const purchasedTier = (subscription?.plan as PlanTier) ?? "pos";
  const isDowngraded = purchasedTier !== currentTier;

  if (effectiveStatus === "trialing" && subscription) {
    const trialEndsAt = effectiveTrialEndsAt(subscription);
    const daysLeft = Math.ceil((trialEndsAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
    if (daysLeft > 3) return null;
    return (
      <Card className="mb-6 border-l-4 border-l-warning-500 bg-warning-50 p-4 text-sm text-warning-700 dark:bg-slate-800 dark:text-warning-500">
        <p className="font-semibold">
          {daysLeft <= 0
            ? "Your free trial ends today."
            : `Your free trial ends in ${daysLeft} day${daysLeft === 1 ? "" : "s"}.`}
        </p>
        <p className="mt-1">
          Contact your platform admin to activate a paid plan before then to keep access
          {showPlanLink && (
            <>
              , or{" "}
              <Link href="/settings/plan" className="font-semibold underline">
                view plan details
              </Link>
            </>
          )}
          .
        </p>
      </Card>
    );
  }

  if (effectiveStatus === "active" || effectiveStatus === "trialing" || effectiveStatus === "canceled") {
    return null;
  }

  if (effectiveStatus === "expired" || effectiveStatus === "maintenance_overdue") {
    return (
      <Card className="mb-6 border-l-4 border-l-danger-500 bg-danger-50 p-4 text-sm text-danger-700 dark:bg-slate-800 dark:text-danger-500">
        <p className="font-semibold">
          {effectiveStatus === "expired"
            ? "Your subscription has expired."
            : "Your lifetime plan's maintenance fee is overdue."}
        </p>
        <p className="mt-1">
          {effectiveStatus === "expired"
            ? `You've been moved to the free ${PLAN_TIERS.pos.name} plan until it's renewed.`
            : `You've been moved to the free ${PLAN_TIERS.pos.name} plan — your ${PLAN_TIERS[purchasedTier].name} features return as soon as the maintenance fee is paid (there's a ${LIFETIME_MAINTENANCE_GRACE_DAYS}-day grace period after it comes due before this happens).`}{" "}
          Contact your platform admin to sort this out
          {showPlanLink && (
            <>
              , or{" "}
              <Link href="/settings/plan" className="font-semibold underline">
                view plan details
              </Link>
            </>
          )}
          .
        </p>
      </Card>
    );
  }

  if (effectiveStatus === "maintenance_due") {
    return (
      <Card className="mb-6 border-l-4 border-l-warning-500 bg-warning-50 p-4 text-sm text-warning-700 dark:bg-slate-800 dark:text-warning-500">
        <p className="font-semibold">Your lifetime plan&apos;s maintenance fee is due.</p>
        <p className="mt-1">
          Pay it within {LIFETIME_MAINTENANCE_GRACE_DAYS} days of the due date to keep your{" "}
          {PLAN_TIERS[purchasedTier].name}-tier features. Contact your platform admin
          {showPlanLink && (
            <>
              , or{" "}
              <Link href="/settings/plan" className="font-semibold underline">
                view plan details
              </Link>
            </>
          )}
          .
        </p>
      </Card>
    );
  }

  // past_due — a monthly tenant flagged by the admin but not yet past the paid-through date.
  return (
    <Card className="mb-6 border-l-4 border-l-warning-500 bg-warning-50 p-4 text-sm text-warning-700 dark:bg-slate-800 dark:text-warning-500">
      <p className="font-semibold">Your subscription payment is past due.</p>
      <p className="mt-1">
        Please settle it to avoid losing access when the current period ends. Contact your platform admin
        {showPlanLink && (
          <>
            , or{" "}
            <Link href="/settings/plan" className="font-semibold underline">
              view plan details
            </Link>
          </>
        )}
        .
      </p>
    </Card>
  );
}
