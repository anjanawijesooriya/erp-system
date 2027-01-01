import { signOut } from "@/auth";
import { LogoMark } from "./logo";
import { SignOutIcon } from "./icons";

export type AccessLockedVariant = "admin_locked" | "maintenance";

const HEADING: Record<AccessLockedVariant, string> = {
  admin_locked: "This account has been locked",
  maintenance: "Scheduled maintenance",
};

/**
 * Full-page block for the two admin-initiated access blocks that aren't
 * billing-related (see TrialLockedScreen for the billing-lapse ones):
 * a platform admin manually locking a tenant, and a maintenance window
 * (per-tenant or platform-wide). Shown instead of the normal app chrome.
 */
export function AccessLockedScreen({
  tenantName,
  variant,
  detail,
  until,
}: {
  tenantName: string;
  variant: AccessLockedVariant;
  /** Admin-supplied note — lock reason, or the maintenance message. */
  detail?: string | null;
  /** Maintenance only — an informational ETA, not enforced. */
  until?: Date | null;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <LogoMark className="mx-auto h-10 w-10" />
        <h1 className="mt-5 text-lg font-semibold text-slate-900">{HEADING[variant]}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {variant === "admin_locked"
            ? `${tenantName}'s access has been paused by a platform admin.`
            : `${tenantName} is temporarily unavailable while we carry out scheduled maintenance.`}
        </p>
        {detail && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{detail}</p>}
        {variant === "maintenance" && until && (
          <p className="mt-3 text-sm text-slate-500">
            Expected back by{" "}
            <span className="font-medium text-slate-900">
              {until.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
            </span>
            .
          </p>
        )}
        <p className="mt-4 text-sm text-slate-500">
          {variant === "admin_locked"
            ? "Contact your Nexora ERP representative for details."
            : "Your data is safe — nothing is lost, and access resumes automatically once maintenance ends."}
        </p>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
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
