"use client";

import { useActionState, useState } from "react";
import { Card } from "@erp/ui/card";
import { Button } from "@erp/ui/button";
import { setPlatformMaintenanceAction } from "./actions";

export interface PlatformMaintenancePanelProps {
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  maintenanceUntil: string | null;
}

function formatDateTimeInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Platform-wide maintenance switch — while on, every tenant on the system sees a maintenance screen instead of the app, so they're informed in advance rather than just hitting a wall. */
export function PlatformMaintenancePanel(props: PlatformMaintenancePanelProps) {
  const [message, setMessage] = useState(props.maintenanceMessage ?? "");
  const [until, setUntil] = useState(props.maintenanceUntil ? formatDateTimeInput(new Date(props.maintenanceUntil)) : "");
  const [state, formAction, pending] = useActionState(setPlatformMaintenanceAction, undefined);

  return (
    <Card
      className={`mt-6 p-4 ${props.maintenanceMode ? "border-l-4 border-l-warning-500 bg-warning-50" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Platform-wide maintenance</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {props.maintenanceMode
              ? "On — every tenant on the system currently sees a maintenance screen."
              : "Off — switch on before system-wide maintenance so every tenant is informed and locked out safely."}
          </p>
        </div>
      </div>

      <form action={formAction} className="mt-3 flex flex-col gap-3">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-slate-700">Message shown to every tenant</span>
          <textarea
            name="message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            placeholder="e.g. We're upgrading our servers tonight 10pm–12am. Your data is safe."
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-slate-700">Expected back by (optional ETA)</span>
          <input
            type="datetime-local"
            name="until"
            value={until}
            onChange={(e) => setUntil(e.target.value)}
            className="w-full max-w-xs rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          />
        </label>
        {state?.error && <p className="text-sm text-danger-600">{state.error}</p>}
        <div className="flex gap-2">
          {props.maintenanceMode ? (
            <Button type="submit" name="enabled" value="off" variant="outline" disabled={pending}>
              {pending ? "Saving…" : "Turn off"}
            </Button>
          ) : (
            <Button type="submit" name="enabled" value="on" variant="destructive" disabled={pending}>
              {pending ? "Saving…" : "Turn on"}
            </Button>
          )}
          {props.maintenanceMode && (
            <Button type="submit" name="enabled" value="on" variant="outline" disabled={pending}>
              Update message/ETA
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
