import { requireSession } from "@/lib/session";
import { endImpersonationAction } from "@/app/(app)/impersonation-actions";

/** Shown on every tenant-scoped page while a platform admin is "viewing as" this tenant — see lib/impersonation.ts. */
export async function ImpersonationBanner() {
  const session = await requireSession();
  if (!session.impersonatedByEmail) return null;

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 bg-warning-500 px-4 py-2 text-sm font-medium text-slate-900 print:hidden">
      <span>
        You&apos;re viewing this shop as a platform admin — signed in as a stand-in for this tenant, impersonated
        by <strong>{session.impersonatedByEmail}</strong>. Every action taken here is audit-logged.
      </span>
      <form action={endImpersonationAction}>
        <button
          type="submit"
          className="shrink-0 rounded-md bg-slate-900/10 px-3 py-1 font-semibold text-slate-900 hover:bg-slate-900/20"
        >
          Return to admin
        </button>
      </form>
    </div>
  );
}
