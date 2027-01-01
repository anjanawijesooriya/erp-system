import { getTrialBalance } from "./reports";
import { type AgingBucket } from "../aging";
import { listPayablesAging } from "../purchasing/payables";
import { listReceivablesAging } from "../sales/receivables";

export interface AccountingOverview {
  cashPosition: number;
  receivables: number;
  payables: number;
}

function sumByCode(rows: { accountCode: string; balance: string }[], prefixCodes: string[]) {
  return rows
    .filter((r) => prefixCodes.some((code) => r.accountCode === code || r.accountCode.startsWith(`${code}.`)))
    .reduce((sum, r) => sum + Number(r.balance), 0);
}

/**
 * The three numbers a shop owner actually glances at: cash + bank on hand
 * (1000/1010 and any named sub-accounts under them, see bank-accounts.ts),
 * what customers owe (1100), and what's owed to suppliers (2000) — all
 * as-of-now, not a period range.
 */
export async function getAccountingOverview(tenantId: string, branchId?: string): Promise<AccountingOverview> {
  const trialBalance = await getTrialBalance(tenantId, undefined, branchId);
  return {
    cashPosition: sumByCode(trialBalance, ["1000", "1010"]),
    receivables: sumByCode(trialBalance, ["1100"]),
    payables: sumByCode(trialBalance, ["2000"]),
  };
}

const BUCKET_ORDER: AgingBucket[] = ["current", "1-30", "31-60", "61-90", "90+"];

export interface AgingSummaryRow {
  bucket: AgingBucket;
  receivables: number;
  payables: number;
}

/** Outstanding receivables and payables grouped side by side by days-overdue bucket, for the Overview page's aging chart. */
export async function getAgingSummary(tenantId: string, branchId?: string): Promise<AgingSummaryRow[]> {
  const [receivables, payables] = await Promise.all([
    listReceivablesAging(tenantId, branchId),
    listPayablesAging(tenantId, branchId),
  ]);

  const byBucket = new Map<AgingBucket, AgingSummaryRow>(BUCKET_ORDER.map((bucket) => [bucket, { bucket, receivables: 0, payables: 0 }]));
  for (const r of receivables) byBucket.get(r.bucket)!.receivables += Number(r.amountDue);
  for (const p of payables) byBucket.get(p.bucket)!.payables += Number(p.amountDue);

  return BUCKET_ORDER.map((bucket) => byBucket.get(bucket)!);
}
