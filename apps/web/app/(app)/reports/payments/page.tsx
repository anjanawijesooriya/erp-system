import { getPaymentReport } from "@erp/core/reports";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, Card, EmptyState, StatTile } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { requireSession } from "@/lib/session";
import { AccessRestricted } from "@/components/access-restricted";
import { WalletIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";

export default async function PaymentReportsPage() {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.REPORTS_VIEW))) return <AccessRestricted />;
  const rows = await getPaymentReport(tenantId);

  const totalReceived = rows.filter((r) => r.direction === "received").reduce((sum, r) => sum + r.amount, 0);
  const totalPaid = rows.filter((r) => r.direction === "paid").reduce((sum, r) => sum + r.amount, 0);

  return (
    <main className="mx-auto max-w-5xl p-8 print:max-w-none">
      <ReportPrintHeader title="Payment Reports" />
      <div className="print:hidden">
      <PageHeader
        title="Payment reports"
        description="A full audit trail of every payment, received from customers or made to suppliers."
        icon={<WalletIcon className="h-5 w-5" />}
      />

      <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3">
        <StatTile label="Total received" value={totalReceived.toLocaleString(undefined, { maximumFractionDigits: 0 })} tone="accent" />
        <StatTile label="Total paid" value={totalPaid.toLocaleString(undefined, { maximumFractionDigits: 0 })} tone="rose" />
        <StatTile label="Net cash movement" value={(totalReceived - totalPaid).toLocaleString(undefined, { maximumFractionDigits: 0 })} />
      </div>
      </div>

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={<WalletIcon className="h-5 w-5" />} title="No payments recorded yet." description="Customer collections and supplier payments will appear here." />
        </Card>
      ) : (
        <>
        <ReportExportBar
          filename="payment-reports"
          headers={["Date", "Doc #", "Direction", "Party", "Method", "Amount"]}
          rows={rows.map((r) => [r.date, r.docNumber, r.direction, r.party, r.method, r.amount])}
        />
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Doc #</th>
                <th className="px-4 py-2.5">Direction</th>
                <th className="px-4 py-2.5">Party</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.direction}-${r.id}`} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 text-slate-600">{r.date}</td>
                  <td className="px-4 py-2.5 text-slate-600">{r.docNumber}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={r.direction === "received" ? "accent" : "rose"}>{r.direction === "received" ? "Received" : "Paid"}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-slate-900">{r.party}</td>
                  <td className="px-4 py-2.5 capitalize text-slate-600">{r.method.replace(/_/g, " ")}</td>
                  <td className={`px-4 py-2.5 text-right font-medium ${r.direction === "received" ? "text-success-700" : "text-rose-700"}`}>
                    {r.direction === "received" ? "+" : "-"}
                    {r.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </>
      )}
      <ReportPrintFooter />
    </main>
  );
}
