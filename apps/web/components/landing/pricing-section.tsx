"use client";

import { useState } from "react";
import Link from "next/link";
import type { PlanPricing, PlanTier } from "@erp/core/plans";
import { CheckIcon } from "@/components/icons";

const TIER_ORDER: PlanTier[] = ["pos", "business", "erp"];
const TIER_NAME: Record<PlanTier, string> = { pos: "POS", business: "Business", erp: "ERP" };
const TIER_BLURB: Record<PlanTier, string> = {
  pos: "A single till, done right.",
  business: "Multiple branches, full purchasing.",
  erp: "Everything, at any scale.",
};

function formatLkr(amount: number) {
  return `LKR ${amount.toLocaleString()}`;
}

export function PricingSection({ pricing }: { pricing: Record<PlanTier, PlanPricing> }) {
  const [cycle, setCycle] = useState<"monthly" | "lifetime">("monthly");

  return (
    <section id="pricing" className="px-6 py-16 sm:px-12 sm:py-20">
      <div className="mx-auto max-w-6xl space-y-10">
        <div className="space-y-2.5 text-center">
          <h2 className="text-[28px] font-bold tracking-tight">Simple, transparent pricing</h2>
          <p className="mx-auto max-w-lg text-[15px] text-slate-600">
            Start on a 14-day free trial on any plan — no credit card needed. Pay monthly, or buy once and own it
            for life.
          </p>
        </div>

        <div className="flex justify-center">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setCycle("monthly")}
              className={`rounded-md px-4 py-1.5 text-sm font-semibold transition-colors ${
                cycle === "monthly" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCycle("lifetime")}
              className={`rounded-md px-4 py-1.5 text-sm font-semibold transition-colors ${
                cycle === "lifetime" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
              }`}
            >
              Lifetime (one-time)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          {TIER_ORDER.map((tier) => {
            const p = pricing[tier];
            const isFeatured = tier === "business";
            const price = cycle === "monthly" ? p.monthlyPrice : p.oneTimePrice;
            return (
              <div
                key={tier}
                className={`relative flex flex-col gap-5 rounded-2xl border p-7 ${
                  isFeatured ? "border-brand-700 bg-white shadow-[0_24px_48px_-16px_rgba(16,19,35,0.16)]" : "border-slate-200 bg-white"
                }`}
              >
                {isFeatured && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-700 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                    Most popular
                  </span>
                )}
                <div>
                  <h3 className="text-lg font-bold">{TIER_NAME[tier]}</h3>
                  <p className="mt-0.5 text-sm text-slate-500">{TIER_BLURB[tier]}</p>
                </div>
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold tracking-tight">{formatLkr(price)}</span>
                    <span className="text-sm text-slate-400">{cycle === "monthly" ? "/ month" : "one-time"}</span>
                  </div>
                  {cycle === "lifetime" && (
                    <p className="mt-1 text-xs text-slate-400">
                      Free support for year 1, then {formatLkr(p.annualMaintenanceFee)}/year
                    </p>
                  )}
                </div>
                <ul className="flex flex-1 flex-col gap-2.5">
                  {p.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-sm text-slate-600">
                      <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success-600" />
                      {h}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/signup"
                  className={`flex h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold shadow-sm ${
                    isFeatured ? "bg-brand-700 text-white hover:bg-brand-800" : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Start free trial
                </Link>
              </div>
            );
          })}
        </div>
        <p className="text-center text-xs text-slate-400">
          Every plan includes a 14-day trial of its full feature set. Switching plans later never requires a data
          migration.
        </p>
      </div>
    </section>
  );
}
