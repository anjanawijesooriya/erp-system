import Link from "next/link";
import { listPaymentHistory } from "@erp/core/plans";
import { requireAdmin } from "@/lib/require-admin";
import { InternalShell, InternalTopbar } from "@/components/internal-topbar";
import { adminLogoutAction } from "../actions";
import { PaymentsClient } from "./payments-client";

export default async function AdminPaymentsPage() {
  const admin = await requireAdmin();
  const payments = await listPaymentHistory();

  const rows = payments.map((p) => ({
    id: p.id,
    tenantName: p.tenantName,
    tenantSlug: p.tenantSlug,
    plan: p.plan,
    billingCycle: p.billingCycle,
    amount: p.amount,
    currency: p.currency,
    periodEnd: p.periodEnd instanceof Date ? p.periodEnd.toISOString() : p.periodEnd,
    recordedBy: p.recordedBy,
    createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt),
  }));

  return (
    <InternalShell>
      <InternalTopbar label="Platform admin" title="Nexora ERP" subtitle={`Signed in as ${admin.email}`} logoutAction={adminLogoutAction} />
      <main className="mx-auto max-w-6xl p-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Payment history</h1>
            <p className="mt-1 text-sm text-slate-500">Every payment recorded against any tenant, newest first.</p>
          </div>
          <Link href="/admin" className="text-sm font-medium text-brand-700 hover:underline">
            ← Tenants
          </Link>
        </div>
        <PaymentsClient payments={rows} />
      </main>
    </InternalShell>
  );
}
