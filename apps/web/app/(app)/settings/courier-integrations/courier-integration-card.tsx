"use client";

import { useActionState, useState } from "react";
import { Button } from "@erp/ui/button";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { saveCourierIntegrationAction } from "./actions";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

export function CourierIntegrationCard({
  provider,
  label,
  enabled,
  clientId,
  apiKey,
  defaultParcelWeightKg,
  defaultParcelDescription,
  canManage,
}: {
  provider: string;
  label: string;
  enabled: boolean;
  clientId: string | null;
  apiKey: string | null;
  defaultParcelWeightKg: string | null;
  defaultParcelDescription: string | null;
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveCourierIntegrationAction, undefined);
  useActionToast(state, pending, "Courier settings saved.");
  const [isEnabled, setIsEnabled] = useState(enabled);

  return (
    <Card className="p-5">
      <form action={formAction} className="flex flex-col gap-3.5">
        <input type="hidden" name="provider" value={provider} />
        <input type="hidden" name="enabled" value={isEnabled ? "true" : "false"} />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm font-bold text-slate-900">{label}</h3>
            <Badge tone={isEnabled ? "accent" : "slate"}>{isEnabled ? "Enabled" : "Not enabled"}</Badge>
          </div>
          {canManage && (
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
              <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} className="h-4 w-4" />
              Enable
            </label>
          )}
        </div>

        {isEnabled && canManage && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Client ID</label>
              <input name="clientId" defaultValue={clientId ?? ""} placeholder="e.g. 1000" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">API key</label>
              <input name="apiKey" type="password" defaultValue={apiKey ?? ""} placeholder="e.g. apkx1000pykx" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Default parcel weight (kg)</label>
              <input
                name="defaultParcelWeightKg"
                type="number"
                step="0.1"
                min="0"
                defaultValue={defaultParcelWeightKg ?? ""}
                placeholder="1.0"
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Default parcel description</label>
              <input
                name="defaultParcelDescription"
                defaultValue={defaultParcelDescription ?? ""}
                placeholder="Invoice order items"
                className={inputClass}
              />
            </div>
          </div>
        )}

        {canManage && (
          <Button type="submit" disabled={pending} className="self-start">
            {pending ? "Saving..." : "Save"}
          </Button>
        )}
      </form>
    </Card>
  );
}
