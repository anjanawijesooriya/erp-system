"use client";

import { useState, useTransition } from "react";
import type { TenantFeatureKey } from "@erp/core/plans";
import { useToast } from "@erp/ui/toast";
import { toggleTenantFeatureAction } from "./actions";

interface FeatureItem {
  key: TenantFeatureKey;
  label: string;
  description: string;
  enabled: boolean;
}

export function FeatureToggleList({
  items,
  businessType,
}: {
  items: FeatureItem[];
  businessType: string | null;
}) {
  const [state, setState] = useState(() => new Map(items.map((item) => [item.key, item.enabled])));
  const [pendingKey, setPendingKey] = useState<TenantFeatureKey | null>(null);
  const [, startTransition] = useTransition();
  const toast = useToast();

  function handleToggle(key: TenantFeatureKey, next: boolean) {
    setState((prev) => new Map(prev).set(key, next));
    setPendingKey(key);
    startTransition(async () => {
      const result = await toggleTenantFeatureAction(key, next);
      setPendingKey(null);
      if (result.error) {
        setState((prev) => new Map(prev).set(key, !next));
        toast(result.error, "error");
      }
    });
  }

  return (
    <>
      {businessType && (
        <p className="px-5 py-3 text-xs text-slate-500">
          Business type: <span className="font-medium text-slate-700">{businessType}</span> — these
          defaults were applied at signup and can be changed individually below.
        </p>
      )}
      {items.map((item) => {
        const enabled = state.get(item.key) ?? item.enabled;
        const pending = pendingKey === item.key;
        return (
          <div key={item.key} className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-slate-900">{item.label}</p>
              <p className="mt-0.5 text-[13px] text-slate-500">{item.description}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-label={`Toggle ${item.label}`}
              disabled={pending}
              onClick={() => handleToggle(item.key, !enabled)}
              className={`inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
                enabled ? "bg-brand-700" : "bg-slate-400"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform ${
                  enabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        );
      })}
    </>
  );
}
