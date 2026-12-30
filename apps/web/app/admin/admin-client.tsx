"use client";

import { useMemo, useState } from "react";
import { Card, StatTile } from "@erp/ui/card";
import { Badge, type BadgeTone } from "@erp/ui/badge";
import { Pagination } from "@erp/ui/pagination";
import { DataTable, type DataTableColumn } from "@erp/ui/data-table";
import { BuildingIcon, SearchIcon, AlertTriangleIcon } from "@/components/icons";
import { AdminIssueStatusSelect } from "./issue-status-select";
import { ImpersonateButton } from "./impersonate-button";
import { TenantActions } from "./tenant-actions";
import { PlatformMaintenancePanel } from "./platform-maintenance-panel";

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
  trialEndsAt: string | null;
  nextBillingDate: string | null;
  branchCount: number;
  userCount: number;
  productCount: number;
  signedUpAt: string;
  isActive: boolean;
  lockedReason: string | null;
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  maintenanceUntil: string | null;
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
  trial_expired: "rose",
  maintenance_due: "amber",
  maintenance_overdue: "rose",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  trialing: "Trialing",
  past_due: "Past due",
  canceled: "Canceled",
  expired: "Expired",
  trial_expired: "Trial ended — locked",
  maintenance_due: "Maintenance due",
  maintenance_overdue: "Maintenance overdue",
};

const TENANT_PAGE_SIZE = 10;

export function AdminDashboardClient({
  tenants,
  issues,
  platformMaintenance,
}: {
  tenants: TenantRow[];
  issues: IssueRow[];
  platformMaintenance: { maintenanceMode: boolean; maintenanceMessage: string | null; maintenanceUntil: string | null };
}) {
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const activeCount = tenants.filter((t) => t.effectiveStatus === "active").length;
  const trialingCount = tenants.filter((t) => t.effectiveStatus === "trialing").length;
  const needsAttentionCount = tenants.filter((t) =>
    ["expired", "trial_expired", "past_due", "maintenance_due", "maintenance_overdue"].includes(t.effectiveStatus),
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

  const tenantColumns: DataTableColumn<TenantRow>[] = [
    {
      key: "name",
      header: "Tenant",
      render: (t) => <span className="font-medium text-slate-900">{t.name}</span>,
    },
    {
      key: "slug",
      header: "Slug",
      hideBelow: "md",
      render: (t) => <span className="text-slate-500">{t.slug}</span>,
    },
    {
      key: "plan",
      header: "Plan",
      render: (t) => (
        <>
          <div className="font-medium uppercase text-slate-700">{t.plan ?? "—"}</div>
          <div className="text-xs capitalize text-slate-400">{t.billingCycle ?? "monthly"}</div>
        </>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (t) => (
        <>
          <Badge tone={STATUS_TONE[t.effectiveStatus] ?? "slate"}>
            {STATUS_LABEL[t.effectiveStatus] ?? t.effectiveStatus}
          </Badge>
          {t.amount && (
            <div className="mt-1 text-xs text-slate-500">
              {t.currency ?? "LKR"} {Number(t.amount).toLocaleString()}
            </div>
          )}
          {(t.effectiveStatus === "trialing" || t.effectiveStatus === "trial_expired") && t.trialEndsAt && (
            <div className="mt-1 text-xs text-slate-500">
              {t.effectiveStatus === "trial_expired" ? "Trial ended " : "Trial ends "}
              {new Date(t.trialEndsAt).toLocaleDateString()}
            </div>
          )}
          {t.nextBillingDate && (
            <div className="mt-1 text-xs text-slate-500">
              {t.billingCycle === "lifetime" ? "Maintenance due " : "Renews "}
              {new Date(t.nextBillingDate).toLocaleDateString()}
            </div>
          )}
          {!t.isActive && (
            <div className="mt-1">
              <Badge tone="rose">Locked</Badge>
            </div>
          )}
          {t.maintenanceMode && (
            <div className="mt-1">
              <Badge tone="amber">Under maintenance</Badge>
            </div>
          )}
        </>
      ),
    },
    {
      key: "branches",
      header: "Branches",
      align: "right",
      hideBelow: "lg",
      render: (t) => t.branchCount,
    },
    {
      key: "users",
      header: "Users",
      align: "right",
      hideBelow: "lg",
      render: (t) => t.userCount,
    },
    {
      key: "products",
      header: "Products",
      align: "right",
      hideBelow: "lg",
      render: (t) => t.productCount,
    },
    {
      key: "signedUp",
      header: "Signed up",
      hideBelow: "sm",
      render: (t) => <span className="text-slate-500">{new Date(t.signedUpAt).toLocaleDateString()}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      className: "whitespace-nowrap",
      render: (t) => (
        <div className="flex items-center gap-1">
          <ImpersonateButton tenantId={t.id} />
          <TenantActions
            tenantId={t.id}
            tenantName={t.name}
            tenantSlug={t.slug}
            isActive={t.isActive}
            lockedReason={t.lockedReason}
            maintenanceMode={t.maintenanceMode}
            maintenanceMessage={t.maintenanceMessage}
            maintenanceUntil={t.maintenanceUntil}
            isTrialing={t.effectiveStatus === "trialing" || t.effectiveStatus === "trial_expired"}
            billing={{
              plan: t.plan,
              status: t.subscriptionStatus,
              billingCycle: t.billingCycle,
              amount: t.amount,
              currency: t.currency,
              currentPeriodEnd: t.currentPeriodEnd,
            }}
          />
        </div>
      ),
    },
  ];

  const issueColumns: DataTableColumn<IssueRow>[] = [
    { key: "tenant", header: "Tenant", render: (i) => i.tenantName },
    {
      key: "title",
      header: "Title",
      render: (i) => (
        <>
          <div className="font-medium text-slate-900">{i.title}</div>
          {i.description && <div className="text-xs text-slate-500">{i.description}</div>}
        </>
      ),
    },
    {
      key: "severity",
      header: "Severity",
      render: (i) => (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${SEVERITY_BADGE[i.severity]}`}>
          {i.severity}
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      hideBelow: "sm",
      render: (i) => <span className="text-slate-500">{new Date(i.createdAt).toLocaleDateString()}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (i) => <AdminIssueStatusSelect issueId={i.id} status={i.status} />,
    },
  ];

  return (
    <main className="mx-auto max-w-6xl p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tenants</h1>
          <p className="mt-1 text-sm text-slate-500">Every shop running on Nexora ERP, and their plan/usage.</p>
        </div>
        <div className="flex items-center gap-4">
          <a href="/admin/audit-log" className="text-sm font-medium text-brand-700 hover:underline">
            Audit log →
          </a>
          <a href="/admin/payments" className="text-sm font-medium text-brand-700 hover:underline">
            Payment history →
          </a>
        </div>
      </div>

      <PlatformMaintenancePanel
        maintenanceMode={platformMaintenance.maintenanceMode}
        maintenanceMessage={platformMaintenance.maintenanceMessage}
        maintenanceUntil={platformMaintenance.maintenanceUntil}
      />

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
          <option value="trial_expired">Trial ended — locked</option>
          <option value="maintenance_due">Maintenance due</option>
          <option value="maintenance_overdue">Maintenance overdue</option>
          <option value="canceled">Canceled</option>
        </select>
      </Card>

      <DataTable
        columns={tenantColumns}
        rows={pageRows}
        rowKey={(t) => t.id}
        emptyIcon={<BuildingIcon className="h-5 w-5" />}
        emptyTitle="No matching tenants."
        emptyDescription="Try a different search or filter."
        footer={
          <Pagination
            page={pageSafe}
            totalPages={totalPages}
            onChange={setPage}
            summary={`Showing ${(pageSafe - 1) * TENANT_PAGE_SIZE + 1}–${Math.min(pageSafe * TENANT_PAGE_SIZE, filtered.length)} of ${filtered.length}`}
          />
        }
      />
      <p className="mt-3 text-xs text-slate-500">
        &quot;View as tenant&quot; signs you in as the tenant&apos;s Owner (or its first active user) so you can see
        exactly what they see — every start is audit-logged, and a banner on every page says you&apos;re
        impersonating. &quot;Log view&quot; just records a lookup without starting a session.
      </p>

      <h2 className="mb-2 mt-10 text-lg font-semibold text-slate-900">Pilot issues (all tenants)</h2>
      <DataTable
        columns={issueColumns}
        rows={issues}
        rowKey={(i) => i.id}
        emptyIcon={<AlertTriangleIcon className="h-5 w-5" />}
        emptyTitle="No issues reported yet."
        emptyDescription="Issues reported from any shop will show up here."
      />
    </main>
  );
}
