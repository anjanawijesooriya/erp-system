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
  accountNumber,
  sandboxMode,
  shipperName,
  shipperPhone,
  shipperEmail,
  shipperAddressLine,
  shipperCity,
  shipperPostalCode,
  shipperCountryCode,
  canManage,
}: {
  provider: string;
  label: string;
  enabled: boolean;
  clientId: string | null;
  apiKey: string | null;
  defaultParcelWeightKg: string | null;
  defaultParcelDescription: string | null;
  accountNumber: string | null;
  sandboxMode: boolean;
  shipperName: string | null;
  shipperPhone: string | null;
  shipperEmail: string | null;
  shipperAddressLine: string | null;
  shipperCity: string | null;
  shipperPostalCode: string | null;
  shipperCountryCode: string | null;
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveCourierIntegrationAction, undefined);
  useActionToast(state, pending, "Courier settings saved.");
  const [isEnabled, setIsEnabled] = useState(enabled);
  const [isSandbox, setIsSandbox] = useState(sandboxMode);
  const isDhl = provider === "dhl";

  return (
    <Card className="p-5">
      <form action={formAction} className="flex flex-col gap-3.5">
        <input type="hidden" name="provider" value={provider} />
        <input type="hidden" name="enabled" value={isEnabled ? "true" : "false"} />
        {isDhl && <input type="hidden" name="sandboxMode" value={isSandbox ? "true" : "false"} />}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm font-bold text-slate-900">{label}</h3>
            <Badge tone={isEnabled ? "accent" : "slate"}>{isEnabled ? "Enabled" : "Not enabled"}</Badge>
            {isDhl && (
              <Badge tone="sky">Live API</Badge>
            )}
          </div>
          {canManage && (
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
              <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} className="h-4 w-4" />
              Enable
            </label>
          )}
        </div>

        {isDhl && (
          <p className="text-xs text-slate-500">
            DHL publishes a real API (MyDHL API) — this talks to it directly once configured below. Needs a live DHL
            Express customer account; get credentials at{" "}
            <a href="https://developer.dhl.com" target="_blank" rel="noreferrer" className="text-brand-700 hover:underline">
              developer.dhl.com
            </a>
            .
          </p>
        )}

        {isEnabled && canManage && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">{isDhl ? "API key" : "Client ID"}</label>
              <input name="clientId" defaultValue={clientId ?? ""} placeholder={isDhl ? "DHL API key" : "e.g. 1000"} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">{isDhl ? "API secret" : "API key"}</label>
              <input
                name="apiKey"
                type="password"
                defaultValue={apiKey ?? ""}
                placeholder={isDhl ? "DHL API secret" : "e.g. apkx1000pykx"}
                className={inputClass}
              />
            </div>

            {isDhl && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">DHL Express account number</label>
                  <input name="accountNumber" defaultValue={accountNumber ?? ""} placeholder="e.g. 123456789" className={inputClass} />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-2 text-xs font-medium text-slate-500">
                    <input type="checkbox" checked={isSandbox} onChange={(e) => setIsSandbox(e.target.checked)} className="h-4 w-4" />
                    Use DHL's test/sandbox environment
                  </label>
                  <p className="text-[11px] text-slate-400">Uncheck once you're ready to book real shipments.</p>
                </div>

                <div className="sm:col-span-2 mt-1 border-t border-slate-100 pt-3">
                  <p className="mb-2 text-xs font-semibold text-slate-700">Ship-from address (your account's registered address)</p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Company / shipper name</label>
                  <input name="shipperName" defaultValue={shipperName ?? ""} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Phone</label>
                  <input name="shipperPhone" defaultValue={shipperPhone ?? ""} placeholder="+94771234567" className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Email (optional)</label>
                  <input name="shipperEmail" type="email" defaultValue={shipperEmail ?? ""} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Address line</label>
                  <input name="shipperAddressLine" defaultValue={shipperAddressLine ?? ""} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">City</label>
                  <input name="shipperCity" defaultValue={shipperCity ?? ""} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Postal code</label>
                  <input name="shipperPostalCode" defaultValue={shipperPostalCode ?? ""} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Country code (ISO-2)</label>
                  <input
                    name="shipperCountryCode"
                    defaultValue={shipperCountryCode ?? ""}
                    maxLength={2}
                    placeholder="LK"
                    className={`${inputClass} uppercase`}
                  />
                </div>
              </>
            )}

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
