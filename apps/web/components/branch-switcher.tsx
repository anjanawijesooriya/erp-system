"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { BuildingIcon, CheckIcon, ChevronIcon } from "./icons";
import { switchActiveBranchAction } from "@/app/(app)/switch-branch-action";

interface Branch {
  id: string;
  name: string;
  address: string | null;
  isHeadOffice: boolean;
}

/** Header "working as" branch selector — scopes dashboard/report views to one branch, mirroring AsipBook's top-nav switcher. Doesn't change which branch a document is posted to; that's still its own explicit field on each form. */
export function BranchSwitcher({ branches, activeBranchId }: { branches: Branch[]; activeBranchId: string | null }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const active = branches.find((b) => b.id === activeBranchId) ?? branches[0];

  useEffect(() => {
    function onClickAway(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickAway);
    return () => document.removeEventListener("mousedown", onClickAway);
  }, []);

  if (branches.length <= 1) {
    return (
      <span className="hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-600 sm:flex">
        <BuildingIcon className="h-4 w-4 text-slate-400" />
        {active?.name}
      </span>
    );
  }

  function select(branchId: string) {
    setOpen(false);
    startTransition(async () => {
      await switchActiveBranchAction(branchId);
    });
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={pending}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
      >
        <BuildingIcon className="h-4 w-4 text-brand-600" />
        <span className="max-w-[9rem] truncate">{active?.name}</span>
        <ChevronIcon className={`h-3.5 w-3.5 text-slate-400 transition-transform ${open ? "rotate-90" : ""}`} />
      </button>

      {open && (
        <div
          className="absolute left-0 top-[calc(100%+6px)] z-50 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
          style={{ animation: "dialog-in 0.12s ease-out" }}
        >
          <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Select Branch</p>
          {branches.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => select(b.id)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                b.id === active?.id ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <BuildingIcon className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{b.name}</span>
                {b.address && <span className="block truncate text-xs text-slate-400">{b.address}</span>}
              </span>
              {b.id === active?.id && <CheckIcon className="h-4 w-4 shrink-0 text-brand-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
