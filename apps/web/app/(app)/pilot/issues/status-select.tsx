"use client";

import { useState, useTransition } from "react";
import { updateIssueStatusAction } from "./actions";

/**
 * Tenant side of the issue workflow. Only shown once an admin has marked the
 * issue "resolved" — before that, or after the tenant closes it, the caller
 * renders a plain status badge instead (see page.tsx). The tenant's only two
 * moves from here are confirming the fix (closes it) or reopening it.
 */
export function ResolutionActions({ issueId }: { issueId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(status: "open" | "closed") {
    setError(null);
    startTransition(async () => {
      const result = await updateIssueStatusAction(issueId, status);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => run("closed")}
          className="rounded-md bg-success-50 px-2 py-1 text-xs font-medium text-success-700 hover:bg-success-100 disabled:opacity-50"
        >
          Confirm fix
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run("open")}
          className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          Reopen
        </button>
      </div>
      {error && <span className="text-xs text-danger-600">{error}</span>}
    </div>
  );
}
