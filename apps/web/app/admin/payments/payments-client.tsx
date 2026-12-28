"use client";

import { useMemo, useState } from "react";
import { Card, StatTile } from "@erp/ui/card";
import { DataTable, type DataTableColumn } from "@erp/ui/data-table";
import { ReceiptIcon } from "@/components/icons";

interface PaymentRow {
  id: string;
  tenantName: string;
  tenantSlug: string;
  plan: string;
  billingCycle: string;
  amount: string;
  currency: string;
  periodEnd: string | null;
  recordedBy: string | null;
  createdAt: string;
}

export function PaymentsClient({ payments }: { payments: PaymentRow[] }) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    if (!search) return payments;
    const q = search.toLowerCase();
    return payments.filter((p) => p.tenantName.toLowerCase().includes(q) || p.tenantSlug.toLowerCase().includes(q));
  }, [payments, search]);

  const totalByCurrency = useMemo(() => {
    const totals = new Map<string, number>();
    for (const p of filtered) {
      totals.set(p.currency, (totals.get(p.currency) ?? 0) + Number(p.amount));
    }
    return totals;
  }, [filtered]);

  const columns: DataTableColumn<PaymentRow>[] = [
    {
      key: "tenant",
      header: "Tenant",
      render: (p) => (
        <>
          <div className="font-medium text-slate-900">{p.tenantName}</div>
          <div className="text-xs text-slate-400">{p.tenantSlug}</div>
        </>
      ),
    },
    {
      key: "plan",
      header: "Plan",
      render: (p) => (
        <>
          <div className="font-medium uppercase text-slate-700">{p.plan}</div>
          <div className="text-xs capitalize text-slate-400">{p.billingCycle}</div>
        </>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (p) => (
        <span className="font-semibold text-slate-900">
          {p.currency} {Number(p.amount).toLocaleString()}
        </span>
      ),
    },
    {
      key: "periodEnd",
      header: "Covers through",
      hideBelow: "sm",
      render: (p) => <span className="text-slate-500">{p.periodEnd ? new Date(p.periodEnd).toLocaleDateString() : "—"}</span>,
    },
    {
      key: "recordedBy",
      header: "Recorded by",
      hideBelow: "md",
      render: (p) => <span className="text-slate-500">{p.recordedBy ?? "—"}</span>,
    },
    {
      key: "createdAt",
      header: "Recorded on",
      render: (p) => <span className="text-slate-500">{new Date(p.createdAt).toLocaleString()}</span>,
    },
  ];

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatTile label="Total payments" value={String(payments.length)} />
        {[...totalByCurrency.entries()].map(([currency, total]) => (
          <StatTile key={currency} label={`Total (${currency})`} value={total.toLocaleString()} />
        ))}
      </div>

      <Card className="mb-4 mt-6 flex items-center gap-3 p-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by tenant name or slug…"
          className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        />
      </Card>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(p) => p.id}
        emptyIcon={<ReceiptIcon className="h-5 w-5" />}
        emptyTitle="No payments recorded yet."
        emptyDescription="Payments recorded from any tenant's Billing dialog will show up here."
      />
    </>
  );
}
