"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/inventory", label: "Stock" },
  { href: "/inventory/batches", label: "Batches" },
  { href: "/inventory/transfers", label: "Transfers" },
  { href: "/inventory/adjustments", label: "Adjustments" },
  { href: "/inventory/counts", label: "Stock Counts" },
  { href: "/inventory/material-issues", label: "Material Issues" },
  { href: "/inventory/supplier-material-issues", label: "Supplier Material Issues" },
  { href: "/inventory/spare-part-requests", label: "Spare Part Requests" },
];

export function InventoryTabs() {
  const pathname = usePathname();

  return (
    <div className="mb-6 flex gap-1 border-b border-slate-200">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              active ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
