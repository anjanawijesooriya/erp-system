"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { SearchIcon, BuildingIcon } from "@/components/icons";

interface TenantRow {
  id: string;
  name: string;
  canPostJournals: boolean;
}

const AVATAR_TONES = [
  "bg-brand-50 text-brand-700",
  "bg-success-50 text-success-700",
  "bg-warning-50 text-warning-700",
  "bg-danger-50 text-danger-700",
  "bg-info-50 text-info-700",
];

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0]![0] + parts[1]![0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function toneFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function AccountantDashboardClient({ tenants }: { tenants: TenantRow[] }) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    if (!search) return tenants;
    const q = search.toLowerCase();
    return tenants.filter((t) => t.name.toLowerCase().includes(q));
  }, [tenants, search]);

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Your companies</h1>
      <p className="mt-1 text-sm text-slate-500">Pick a company to view its books. All access here is view-only.</p>

      {tenants.length > 0 && (
        <div className="relative mt-5 max-w-sm">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search companies…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
        </div>
      )}

      {tenants.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={<BuildingIcon className="h-5 w-5" />} title="No companies have granted you access yet." description="Ask a company's owner to invite your email from their Settings → Accountants page." />
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="mt-6">
          <EmptyState icon={<SearchIcon className="h-5 w-5" />} title="No matching companies." description="Try a different search." />
        </Card>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filtered.map((t) => (
            <Link
              key={t.id}
              href={`/accountant/${t.id}`}
              className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-sm font-bold ${toneFor(t.id)}`}>
                {initialsOf(t.name)}
              </span>
              <div className="flex-1">
                <p className="font-medium text-slate-900">{t.name}</p>
                <Badge tone={t.canPostJournals ? "accent" : "slate"}>{t.canPostJournals ? "Can post journals" : "View only"}</Badge>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
