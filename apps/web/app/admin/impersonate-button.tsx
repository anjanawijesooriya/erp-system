"use client";

import { useActionState } from "react";
import { startImpersonationAction } from "./actions";

/** Signs the platform admin in as this tenant's Owner (or first active user) — see actions.ts. */
export function ImpersonateButton({ tenantId }: { tenantId: string }) {
  const [state, formAction, pending] = useActionState(startImpersonationAction, undefined);

  return (
    <form action={formAction}>
      <input type="hidden" name="tenantId" value={tenantId} />
      <button
        type="submit"
        disabled={pending}
        className="text-xs font-medium text-brand-700 hover:underline disabled:opacity-60 dark:text-brand-400"
      >
        {pending ? "Starting..." : "View as tenant"}
      </button>
      {state?.error && <p className="mt-1 text-xs text-danger-600">{state.error}</p>}
    </form>
  );
}
