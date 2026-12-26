"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { BellIcon } from "./icons";
import { dismissNotificationAction } from "./notification-bell-actions";

interface NotificationItem {
  dismissKey: string;
  severity: "warning" | "critical";
  message: string;
  link: string;
}

export function NotificationBellClient({ items }: { items: NotificationItem[] }) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickAway(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickAway);
    return () => document.removeEventListener("mousedown", onClickAway);
  }, []);

  const visible = items.filter((i) => !dismissed.includes(i.dismissKey));

  function dismiss(key: string) {
    setDismissed((d) => [...d, key]);
    startTransition(async () => {
      await dismissNotificationAction(key);
    });
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
        aria-label="Notifications"
      >
        <BellIcon className="h-[18px] w-[18px]" />
        {visible.length > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold text-white">
            {visible.length > 9 ? "9+" : visible.length}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-80 rounded-xl border border-slate-200 bg-white shadow-lg"
          style={{ animation: "dialog-in 0.12s ease-out" }}
        >
          <div className="border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900">Notifications</div>
          <div className="max-h-80 overflow-y-auto">
            {visible.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-slate-400">You&apos;re all caught up.</p>
            ) : (
              visible.map((item) => (
                <div key={item.dismissKey} className="flex items-start gap-2.5 border-b border-slate-50 px-4 py-3 last:border-0">
                  <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${item.severity === "critical" ? "bg-rose-600" : "bg-amber-500"}`} />
                  <div className="min-w-0 flex-1">
                    <Link href={item.link} onClick={() => setOpen(false)} className="text-xs leading-snug text-slate-700 hover:underline">
                      {item.message}
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismiss(item.dismissKey)}
                    className="shrink-0 text-[11px] font-medium text-slate-400 hover:text-slate-700"
                  >
                    Dismiss
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
