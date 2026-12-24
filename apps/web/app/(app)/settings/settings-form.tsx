"use client";

import { useActionState, useState } from "react";
import { Button } from "@erp/ui/button";
import { useActionToast } from "@/lib/use-action-toast";
import { updateSettingsAction } from "./actions";

export function SettingsForm({
  currentPhone,
  dailySummaryEmailEnabled,
  dailySummaryEmail,
}: {
  currentPhone: string | null;
  dailySummaryEmailEnabled: boolean;
  dailySummaryEmail: string | null;
}) {
  const [state, formAction, pending] = useActionState(updateSettingsAction, undefined);
  useActionToast(state, pending, "Settings saved.");
  const [emailEnabled, setEmailEnabled] = useState(dailySummaryEmailEnabled);

  return (
    <form action={formAction} className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
      <div className="mb-4">
        <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            name="dailySummaryEmailEnabled"
            value="true"
            checked={emailEnabled}
            onChange={(e) => setEmailEnabled(e.target.checked)}
            className="h-4 w-4 accent-brand-700"
          />
          Send daily summary email
        </label>
        <p className="mb-2 text-xs text-slate-500">
          A daily recap (sales, invoice count, top product, low stock) sent every evening.
        </p>
        <div className="max-w-sm">
          <label className="mb-1.5 block text-xs font-medium text-slate-600">
            Send to (leave blank to use the owner&apos;s own login email)
          </label>
          <input
            name="dailySummaryEmail"
            type="email"
            defaultValue={dailySummaryEmail ?? ""}
            placeholder="owner@example.com"
            disabled={!emailEnabled}
            className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm disabled:bg-slate-50 disabled:text-slate-400"
          />
        </div>
      </div>

      <label className="mb-1.5 block text-sm font-medium text-slate-700">
        Owner phone (for the daily SMS summary, E.164 format e.g. +94771234567)
      </label>
      <div className="mb-3 flex max-w-sm items-center gap-2">
        <input
          name="ownerPhone"
          defaultValue={currentPhone ?? ""}
          placeholder="+94771234567"
          className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
        />
      </div>
      <p className="mb-3 text-xs text-slate-500">
        Leave blank to disable the daily SMS summary. Requires Notify.lk credentials to be
        configured on the worker (NOTIFYLK_USER_ID / NOTIFYLK_API_KEY) — without those, the
        summary is computed but not sent.
      </p>

      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save"}
      </Button>
    </form>
  );
}
