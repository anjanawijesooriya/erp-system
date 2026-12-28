import type { EffectiveStatus } from "@erp/core/plans";
import { signOut } from "@/auth";
import { LogoMark } from "./logo";
import { SignOutIcon } from "./icons";

const COPY: Record<string, { heading: string; body: string }> = {
  trial_expired: {
    heading: "Your free trial has ended",
    body: "trial is over. Your data is safe and nothing is lost — access just needs a plan to be paid for before it continues.",
  },
  expired: {
    heading: "Your subscription has expired",
    body: "monthly subscription's paid period has ended. Your data is safe and nothing is lost — access resumes as soon as the renewal payment is recorded.",
  },
  maintenance_overdue: {
    heading: "Maintenance fee overdue",
    body: "annual maintenance fee is overdue past the grace period. Your data is safe and nothing is lost — access resumes as soon as it's recorded as paid.",
  },
};

/**
 * Full-page block shown instead of the normal app chrome once a tenant's
 * billing has lapsed with no payment recorded — see
 * isAccessLocked()/getEffectiveStatus() in packages/core/src/plans. Every
 * plan tier is paid (no free tier to fall back to), so a trial that ran
 * out, an expired monthly subscription, and an overdue lifetime maintenance
 * fee are all a hard lock here, not a quiet downgrade — resolved the moment
 * a platform admin records a payment, nothing needs manually unlocking.
 */
export function TrialLockedScreen({
  tenantName,
  reason,
}: {
  tenantName: string;
  reason: EffectiveStatus;
}) {
  const copy = COPY[reason] ?? COPY.trial_expired!;

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <LogoMark className="mx-auto h-10 w-10" />
        <h1 className="mt-5 text-lg font-semibold text-slate-900">{copy.heading}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {tenantName}&apos;s {copy.body}
        </p>
        <p className="mt-4 text-sm text-slate-500">
          Contact your Nexora ERP representative to make a payment — access resumes automatically as soon as it&apos;s
          recorded.
        </p>
        <form action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}>
          <button
            type="submit"
            className="mt-6 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
          >
            <SignOutIcon className="h-4 w-4" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
