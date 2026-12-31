import { listReceivablesAging } from "@erp/core/sales";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, StatTile } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { AccessRestricted } from "@/components/access-restricted";
import { WalletIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { ReceivablesClient } from "./receivables-client";

const BUCKET_LABELS: Record<string, string> = {
  current: "Current",
  "1-30": "1–30 days",
  "31-60": "31–60 days",
  "61-90": "61–90 days",
  "90+": "90+ days",
};

const BUCKET_TONE: Record<string, "default" | "accent" | "amber" | "rose"> = {
  current: "accent",
  "1-30": "amber",
  "31-60": "amber",
  "61-90": "rose",
  "90+": "rose",
};

export default async function ReceivablesAgingPage() {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.RECEIVABLES_VIEW))) return <AccessRestricted />;
  const branchId = await getActiveBranchFilter(tenantId);
  const rows = await listReceivablesAging(tenantId, branchId);

  const totalsByBucket = Object.fromEntries(
    Object.keys(BUCKET_LABELS).map((bucket) => [
      bucket,
      rows.filter((r) => r.bucket === bucket).reduce((sum, r) => sum + Number(r.amountDue), 0),
    ]),
  );

  return (
    <main className="mx-auto max-w-6xl p-8 print:max-w-none">
      <ReportPrintHeader title="Receivables Aging" />
      <div className="print:hidden">
      <PageHeader
        title="Receivables aging"
        description="What's owed by customers, grouped by how overdue it is."
        icon={<WalletIcon className="h-5 w-5" />}
      />

      <div className="mb-6 grid grid-cols-3 gap-3 sm:grid-cols-6">
        <StatTile
          label="Total receivable"
          value={rows.reduce((sum, r) => sum + Number(r.amountDue), 0).toFixed(2)}
          tone="rose"
        />
        {Object.entries(BUCKET_LABELS).map(([bucket, label]) => (
          <StatTile key={bucket} label={label} value={(totalsByBucket[bucket] ?? 0).toFixed(2)} tone={BUCKET_TONE[bucket]} />
        ))}
      </div>
      </div>

      {rows.length > 0 && (
        <ReportExportBar
          filename="receivables-aging"
          headers={["Invoice", "Customer", "Due date", "Amount due", "Days past due", "Bucket"]}
          rows={rows.map((r) => [r.docNumber, r.customerName, r.dueDate, r.amountDue, r.daysPastDue, r.bucket])}
        />
      )}
      <ReceivablesClient rows={rows} />
      <ReportPrintFooter />
    </main>
  );
}
