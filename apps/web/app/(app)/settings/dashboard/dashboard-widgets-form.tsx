"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Card } from "@erp/ui/card";
import { DASHBOARD_WIDGET_LABELS, type DashboardWidgetKey } from "@erp/core/dashboard/constants";
import { setWidgetVisibleAction, moveWidgetAction, reorderWidgetsAction } from "./actions";

interface Pref {
  widgetKey: DashboardWidgetKey;
  visible: boolean;
  sortOrder: number;
}

export function DashboardWidgetsForm({ prefs }: { prefs: Pref[] }) {
  const [pending, startTransition] = useTransition();
  const [order, setOrder] = useState(prefs);
  const [dragKey, setDragKey] = useState<DashboardWidgetKey | null>(null);
  const [dragOverKey, setDragOverKey] = useState<DashboardWidgetKey | null>(null);

  function toggle(key: DashboardWidgetKey, visible: boolean) {
    setOrder((prev) => prev.map((p) => (p.widgetKey === key ? { ...p, visible } : p)));
    startTransition(async () => {
      await setWidgetVisibleAction(key, visible);
    });
  }

  function move(key: DashboardWidgetKey, direction: "up" | "down") {
    const index = order.findIndex((p) => p.widgetKey === key);
    const swapWith = direction === "up" ? index - 1 : index + 1;
    if (index === -1 || swapWith < 0 || swapWith >= order.length) return;
    const next = [...order];
    [next[index], next[swapWith]] = [next[swapWith]!, next[index]!];
    setOrder(next);
    startTransition(async () => {
      await moveWidgetAction(key, direction);
    });
  }

  function handleDrop(targetKey: DashboardWidgetKey) {
    setDragOverKey(null);
    if (!dragKey || dragKey === targetKey) {
      setDragKey(null);
      return;
    }
    const fromIndex = order.findIndex((p) => p.widgetKey === dragKey);
    const toIndex = order.findIndex((p) => p.widgetKey === targetKey);
    if (fromIndex === -1 || toIndex === -1) return;

    const next = [...order];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved!);
    setOrder(next);
    setDragKey(null);
    startTransition(async () => {
      await reorderWidgetsAction(next.map((p) => p.widgetKey));
    });
  }

  return (
    <Card className="overflow-hidden p-0">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="w-8 px-4 py-2.5" />
            <th className="px-4 py-2.5">Widget</th>
            <th className="px-4 py-2.5">Visible</th>
            <th className="px-4 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {order.map((p, i) => (
            <tr
              key={p.widgetKey}
              draggable
              onDragStart={() => setDragKey(p.widgetKey)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverKey(p.widgetKey);
              }}
              onDragLeave={() => setDragOverKey((k) => (k === p.widgetKey ? null : k))}
              onDrop={() => handleDrop(p.widgetKey)}
              onDragEnd={() => {
                setDragKey(null);
                setDragOverKey(null);
              }}
              className={`border-t border-slate-100 transition-colors ${
                dragKey === p.widgetKey ? "opacity-40" : ""
              } ${dragOverKey === p.widgetKey && dragKey !== p.widgetKey ? "bg-brand-50" : ""}`}
            >
              <td className="cursor-grab px-4 py-2.5 text-slate-300 active:cursor-grabbing" title="Drag to reorder">
                ⠿
              </td>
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
                  disabled={pending || i === order.length - 1}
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
