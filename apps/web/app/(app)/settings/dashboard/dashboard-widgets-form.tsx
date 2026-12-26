"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Card } from "@erp/ui/card";
import { DASHBOARD_WIDGET_LABELS, type DashboardWidgetKey } from "@erp/core/dashboard/constants";
import { setWidgetVisibleAction, moveWidgetAction } from "./actions";

interface Pref {
  widgetKey: DashboardWidgetKey;
  visible: boolean;
  sortOrder: number;
}

export function DashboardWidgetsForm({ prefs }: { prefs: Pref[] }) {
  const [pending, startTransition] = useTransition();

  function toggle(key: DashboardWidgetKey, visible: boolean) {
    startTransition(async () => {
      await setWidgetVisibleAction(key, visible);
    });
  }

  function move(key: DashboardWidgetKey, direction: "up" | "down") {
    startTransition(async () => {
      await moveWidgetAction(key, direction);
    });
  }

  return (
    <Card className="overflow-hidden p-0">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-2.5">Widget</th>
            <th className="px-4 py-2.5">Visible</th>
            <th className="px-4 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {prefs.map((p, i) => (
            <tr key={p.widgetKey} className="border-t border-slate-100">
              <td className="px-4 py-2.5 font-medium text-slate-900">{DASHBOARD_WIDGET_LABELS[p.widgetKey]}</td>
              <td className="px-4 py-2.5">
                <label className="flex items-center gap-2 text-slate-600">
                  <input
                    type="checkbox"
                    checked={p.visible}
                    disabled={pending}
                    onChange={(e) => toggle(p.widgetKey, e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  {p.visible ? "Shown" : "Hidden"}
                </label>
              </td>
              <td className="px-4 py-2.5 text-right">
                <button
                  type="button"
                  disabled={pending || i === 0}
                  onClick={() => move(p.widgetKey, "up")}
                  className="px-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                  aria-label="Move up"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={pending || i === prefs.length - 1}
                  onClick={() => move(p.widgetKey, "down")}
                  className="px-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                  aria-label="Move down"
                >
                  ↓
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="border-t border-slate-100 px-4 py-3">
        <Link href="/dashboard" className="text-sm font-semibold text-brand-700 hover:text-brand-800">
          ← Back to dashboard
        </Link>
      </div>
    </Card>
  );
}
