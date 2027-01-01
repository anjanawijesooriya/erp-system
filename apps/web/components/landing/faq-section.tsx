"use client";

import { useState } from "react";

const FAQS: { q: string; a: string }[] = [
  {
    q: "How does the 14-day free trial work?",
    a: "Pick any plan during signup and get full access to every feature in that plan for 14 days — no credit card required. You can keep using the system the whole time to see if it fits your business before paying anything.",
  },
  {
    q: "What happens when the trial ends?",
    a: "If no payment has been recorded, access pauses until it is — your data is never lost or deleted. As soon as a payment is confirmed, access resumes automatically.",
  },
  {
    q: "Can I switch plans later?",
    a: "Yes, at any time. Upgrading or downgrading never requires a data migration — your products, customers, invoices and history all carry over as-is.",
  },
  {
    q: "What's the difference between monthly and lifetime pricing?",
    a: "Monthly is a recurring subscription billed every 30 days. Lifetime is a one-time purchase — you own access forever, with free support for the first year and a yearly maintenance fee after that to keep receiving updates and support.",
  },
  {
    q: "Can I run multiple branches or locations?",
    a: "Yes — the Business and ERP plans support multiple branches with shared or branch-specific stock, reporting that rolls up across all of them, and staff access scoped per branch.",
  },
  {
    q: "Is my business data secure?",
    a: "Every shop's data is isolated at the database level, every sensitive action is written to an audit trail, and access is controlled by role-based permissions you set per staff member.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="bg-slate-50 px-6 py-16 sm:px-12 sm:py-20">
      <div className="mx-auto max-w-3xl space-y-10">
        <div className="space-y-2.5 text-center">
          <h2 className="text-[28px] font-bold tracking-tight">Frequently asked questions</h2>
        </div>
        <div className="flex flex-col gap-3">
          {FAQS.map((item, i) => {
            const open = openIndex === i;
            return (
              <div key={item.q} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => setOpenIndex(open ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-slate-900"
                >
                  {item.q}
                  <span className={`text-slate-400 transition-transform ${open ? "rotate-45" : ""}`}>+</span>
                </button>
                {open && <p className="px-5 pb-4 text-sm leading-relaxed text-slate-600">{item.a}</p>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
