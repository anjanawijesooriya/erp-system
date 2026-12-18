"use client";

import { useMemo, useState } from "react";
import { Card, EmptyState, StatTile } from "@erp/ui/card";
import { Badge, type BadgeTone } from "@erp/ui/badge";
import { Pagination } from "@erp/ui/pagination";
import { BuildingIcon, SearchIcon, AlertTriangleIcon } from "@/components/icons";
import { ViewButton } from "./view-button";
import { AdminIssueStatusSelect } from "./issue-status-select";
import { BillingEditor } from "./billing-editor";

interface TenantRow {
  id: string;
  name: string;
  slug: string;
  plan: string | null;
  subscriptionStatus: string | null;
  effectiveStatus: string;
  billingCycle: string | null;
  amount: string | null;
  currency: string | null;
  currentPeriodEnd: string | null;
  branchCount: number;
  userCount: number;
  productCount: number;
  signedUpAt: string;
}

interface IssueRow {
  id: string;
  tenantName: string;
  title: string;
  description: string | null;
  severity: "low" | "medium" | "high" | "critical";
  status: "open" | "in_progress" | "resolved" | "closed";
  createdAt: string;
}

const SEVERITY_BADGE: Record<string, string> = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-amber-100 text-amber-700",
  high: "bg-orange-100 text-orange-700",
  critical: "bg-red-100 text-red-700",
};

const STATUS_TONE: Record<string, BadgeTone> = {
  active: "accent",
  trialing: "amber",
  past_due: "rose",
  canceled: "slate",
  expired: "rose",
  maintenance_due: "amber",
  maintenance_overdue: "rose",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  trialing: "Trialing",
  past_due: "Past due",
  canceled: "Canceled",
  expired: "Expired",
  maintenance_due: "Maintenance due",
  maintenance_overdue: "Maintenance overdue",
};

const TENANT_PAGE_SIZE = 10;

export function AdminDashboardClient({ tenants, issues }: { tenants: TenantRow[]; issues: IssueRow[] }) {
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const activeCount = tenants.filter((t) => t.effectiveStatus === "active").length;
  const trialingCount = tenants.filter((t) => t.effectiveStatus === "trialing").length;
  const needsAttentionCount = tenants.filter((t) =>
    ["expired", "past_due", "maintenance_due", "maintenance_overdue"].includes(t.effectiveStatus),
  ).length;
  const openIssueCount = issues.filter((i) => i.status === "open" || i.status === "in_progress").length;

  const filtered = useMemo(() => {
    return tenants.filter((t) => {
      if (planFilter && t.plan !== planFilter) return false;
      if (statusFilter && t.effectiveStatus !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!t.name.toLowerCase().includes(q) && !t.slug.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [tenants, search, planFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / TENANT_PAGE_SIZE));
  const pageSafe = Math.min(page, totalPages);
  const pageRows = filtered.slice((pageSafe - 1) * TENANT_PAGE_SIZE, pageSafe * TENANT_PAGE_SIZE);

  function updateFilter(fn: () => void) {
    fn();
    setPage(1);
  }

  return (
    <main className="mx-auto max-w-6xl p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tenants</h1>
      <p className="mt-1 text-sm text-slate-500">Every shop running on Nexora ERP, and their plan/usage.</p>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
        <StatTile label="Total tenants" value={String(tenants.length)} />
        <StatTile label="Active" value={String(activeCount)} />
        <StatTile label="Trialing" value={String(trialingCount)} />
        <StatTile label="Needs attention" value={String(needsAttentionCount)} />
        <StatTile label="Open pilot issues" value={String(openIssueCount)} />
      </div>

      <Card className="mb-4 mt-6 flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[240px] flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => updateFilter(() => setSearch(e.target.value))}
            placeholder="Search by name or slug…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
        </div>
        <select
          value={planFilter}
          onChange={(e) => updateFilter(() => setPlanFilter(e.target.value))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          <option value="">All plans</option>
          <option value="pos">POS</option>
          <option value="business">Business</option>
          <option value="erp">ERP</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => updateFilter(() => setStatusFilter(e.target.value))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="trialing">Trialing</option>
          <option value="past_due">Past due</option>
          <option value="expired">Expired</option>
          <option value="maintenance_due">Maintenance due</option>
          <option value="maintenance_overdue">Maintenance overdue</option>
          <option value="canceled">Canceled</option>
        </select>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState icon={<BuildingIcon className="h-5 w-5" />} title="No matching tenants." description="Try a different search or filter." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Tenant</th>
                <th className="px-4 py-2.5">Slug</th>
                <th className="px-4 py-2.5">Plan</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Branches</th>
                <th className="px-4 py-2.5 text-right">Users</th>
                <th className="px-4 py-2.5 text-right">Products</th>
                <th className="px-4 py-2.5">Signed up</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((t) => (
                <tr key={t.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium text-slate-900">{t.name}</td>
                  <td className="px-4 py-2.5 text-slate-500">{t.slug}</td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium uppercase text-slate-700">{t.plan ?? "—"}</div>
                    <div className="text-xs capitalize text-slate-400">{t.billingCycle ?? "monthly"}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={STATUS_TONE[t.effectiveStatus] ?? "slate"}>
                      {STATUS_LABEL[t.effectiveStatus] ?? t.effectiveStatus}
                    </Badge>
                    {t.amount && (
                      <div className="mt-1 text-xs text-slate-500">
                        {t.currency ?? "LKR"} {Number(t.amount).toLocaleString()}
                        {t.currentPeriodEnd &&
                          ` · ${t.billingCycle === "lifetime" ? "maintenance due" : "thru"} ${new Date(t.currentPeriodEnd).toLocaleDateString()}`}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">{t.branchCount}</td>
                  <td className="px-4 py-2.5 text-right">{t.userCount}</td>
                  <td className="px-4 py-2.5 text-right">{t.productCount}</td>
                  <td className="px-4 py-2.5 text-slate-500">{new Date(t.signedUpAt).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-col items-start gap-1.5">
                      <ViewButton tenantId={t.id} />
                      <BillingEditor
                        tenantId={t.id}
                        tenantName={t.name}
                        plan={t.plan}
                        status={t.subscriptionStatus}
                        billingCycle={t.billingCycle}
                        amount={t.amount}
                        currency={t.currency}
                        currentPeriodEnd={t.currentPeriodEnd}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination
            page={pageSafe}
            totalPages={totalPages}
            onChange={setPage}
            summary={`Showing ${(pageSafe - 1) * TENANT_PAGE_SIZE + 1}–${Math.min(pageSafe * TENANT_PAGE_SIZE, filtered.length)} of ${filtered.length}`}
          />
        </Card>
      )}
      <p className="mt-3 text-xs text-slate-500">
        &quot;Log view&quot; records an audit-logged access event rather than swapping into a real tenant
        session — true session impersonation is a follow-up for a dedicated secure flow.
      </p>

      <h2 className="mb-2 mt-10 text-lg font-semibold text-slate-900">Pilot issues (all tenants)</h2>
      {issues.length === 0 ? (
        <Card>
          <EmptyState icon={<AlertTriangleIcon className="h-5 w-5" />} title="No issues reported yet." description="Issues reported from any shop will show up here." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Tenant</th>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Severity</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {issues.map((i) => (
                <tr key={i.id} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-2.5">{i.tenantName}</td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-900">{i.title}</div>
                    {i.description && <div className="text-xs text-slate-500">{i.description}</div>}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${SEVERITY_BADGE[i.severity]}`}>
                      {i.severity}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">{new Date(i.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5">
                    <AdminIssueStatusSelect issueId={i.id} status={i.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </main>
  );
}
