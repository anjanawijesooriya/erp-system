import { listPayablesAging } from "@erp/core/purchasing";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader, StatTile } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { getActiveBranchFilter } from "@/lib/active-branch";
import { ModuleGate } from "@/components/module-gate";
import { AccessRestricted } from "@/components/access-restricted";
import { WalletIcon } from "@/components/icons";
import { ReportExportBar } from "@/components/report-export";
import { ReportPrintHeader, ReportPrintFooter } from "@/components/report-print-header";
import { PayablesClient } from "./payables-client";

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

export default async function PayablesAgingPage() {
  const { tenantId, userId } = await requireSession();
  if (!(await can(userId, PERMISSIONS.PAYABLES_VIEW))) return <AccessRestricted />;
  const branchId = await getActiveBranchFilter(tenantId);
  const rows = await listPayablesAging(tenantId, branchId);

  const totalsByBucket = Object.fromEntries(
    Object.keys(BUCKET_LABELS).map((bucket) => [
      bucket,
      rows.filter((r) => r.bucket === bucket).reduce((sum, r) => sum + Number(r.amountDue), 0),
    ]),
  );

  return (
    <ModuleGate tenantId={tenantId} moduleKey="purchasing">
    <main className="mx-auto max-w-6xl p-8 print:max-w-none">
      <ReportPrintHeader title="Payables Aging" />
      <div className="print:hidden">
      <PageHeader
        title="Payables aging"
        description="What's owed to suppliers, grouped by how overdue it is."
        icon={<WalletIcon className="h-5 w-5" />}
      />

      <div className="mb-6 grid grid-cols-3 gap-3 sm:grid-cols-6">
        <StatTile
          label="Total payable"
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
          filename="payables-aging"
          headers={["Invoice", "Supplier", "Due date", "Amount due", "Days past due", "Bucket"]}
          rows={rows.map((r) => [r.docNumber, r.supplierName, r.dueDate, r.amountDue, r.daysPastDue, r.bucket])}
        />
      )}
      <PayablesClient rows={rows} />
      <ReportPrintFooter />
    </main>
    </ModuleGate>
  );
}
