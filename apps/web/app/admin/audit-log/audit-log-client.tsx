"use client";

import { useMemo, useState } from "react";
import { Badge } from "@erp/ui/badge";
import { Card, StatTile } from "@erp/ui/card";
import { DataTable, type DataTableColumn } from "@erp/ui/data-table";
import { Modal } from "@erp/ui/dialog";
import { ClipboardIcon } from "@/components/icons";

interface AuditRow {
  id: string;
  createdAt: string;
  action: string;
  adminEmail: string | null;
  tenantId: string | null;
  tenantName: string | null;
  tenantSlug: string | null;
  detail: unknown;
}

const ACTION_LABELS: Record<string, string> = {
  "platform_admin.tenant.view": "Viewed tenant",
  "platform_admin.tenant.impersonate_start": "Started impersonation",
  "platform_admin.tenant.lock": "Locked tenant",
  "platform_admin.tenant.unlock": "Unlocked tenant",
  "platform_admin.tenant.extend_trial": "Extended trial",
  "platform_admin.tenant.maintenance_start": "Started maintenance",
  "platform_admin.tenant.maintenance_end": "Ended maintenance",
  "tenant.delete": "Deleted tenant",
  "platform.maintenance_start": "Started platform-wide maintenance",
  "platform.maintenance_end": "Ended platform-wide maintenance",
};

function actionTone(action: string): import("@erp/ui/badge").BadgeTone {
  if (action.includes("delete") || (action.includes("lock") && !action.includes("unlock"))) return "rose";
  if (action.includes("maintenance") || action.includes("impersonate")) return "amber";
  if (action.includes("view")) return "slate";
  return "brand";
}

export function AuditLogClient({ entries }: { entries: AuditRow[] }) {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [inspecting, setInspecting] = useState<AuditRow | null>(null);

  const actions = useMemo(() => Array.from(new Set(entries.map((e) => e.action))).sort(), [entries]);

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        (e.tenantName ?? "").toLowerCase().includes(q) ||
        (e.tenantSlug ?? "").toLowerCase().includes(q) ||
        (e.adminEmail ?? "").toLowerCase().includes(q)
      );
    });
  }, [entries, search, actionFilter]);

  const impersonationCount = entries.filter((e) => e.action === "platform_admin.tenant.impersonate_start").length;
  const deleteCount = entries.filter((e) => e.action === "tenant.delete").length;

  const columns: DataTableColumn<AuditRow>[] = [
    {
      key: "action",
      header: "Action",
      render: (e) => <Badge tone={actionTone(e.action)}>{ACTION_LABELS[e.action] ?? e.action}</Badge>,
    },
    {
      key: "tenant",
      header: "Tenant",
      render: (e) =>
        e.tenantName ? (
          <>
            <div className="font-medium text-slate-900">{e.tenantName}</div>
            <div className="text-xs text-slate-400">{e.tenantSlug}</div>
          </>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: "adminEmail",
      header: "Admin",
      hideBelow: "sm",
      render: (e) => <span className="text-slate-500">{e.adminEmail ?? "—"}</span>,
    },
    {
      key: "createdAt",
      header: "When",
      render: (e) => <span className="text-slate-500">{new Date(e.createdAt).toLocaleString()}</span>,
    },
    {
      key: "detail",
      header: "",
      align: "right",
      render: (e) =>
        e.detail ? (
          <button type="button" onClick={() => setInspecting(e)} className="text-xs font-semibold text-brand-700 hover:underline">
            Details
          </button>
        ) : null,
    },
  ];

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatTile label="Total events" value={String(entries.length)} />
        <StatTile label="Impersonations" value={String(impersonationCount)} />
        <StatTile label="Tenants deleted" value={String(deleteCount)} />
      </div>

      <Card className="mb-4 mt-6 flex flex-wrap items-center gap-3 p-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by tenant or admin email…"
          className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        />
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          <option value="all">All actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>
              {ACTION_LABELS[a] ?? a}
            </option>
          ))}
        </select>
      </Card>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(e) => e.id}
        emptyIcon={<ClipboardIcon className="h-5 w-5" />}
        emptyTitle="No matching audit events."
        emptyDescription="Platform-admin actions like locking a tenant, viewing it, or impersonating a user show up here."
      />

      <Modal open={inspecting !== null} onClose={() => setInspecting(null)} widthClassName="max-w-lg" ariaLabelledBy="audit-detail-title">
        <h2 id="audit-detail-title" className="text-base font-semibold text-slate-900">
          {inspecting ? (ACTION_LABELS[inspecting.action] ?? inspecting.action) : ""}
        </h2>
        {inspecting && (
          <>
            <p className="mt-1 text-xs text-slate-500">
              {inspecting.tenantName ? `${inspecting.tenantName} (${inspecting.tenantSlug}) — ` : ""}
              {new Date(inspecting.createdAt).toLocaleString()}
            </p>
            <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
              {JSON.stringify(inspecting.detail, null, 2)}
            </pre>
          </>
        )}
      </Modal>
    </>
  );
}
