import { NextRequest, NextResponse } from "next/server";
import {
  computeDailySummary,
  formatSummaryEmail,
  formatSummarySms,
  listTenantsForDailySummary,
  listTenantsWithSmsEnabled,
} from "@erp/core/reports";
import { sendEmail, sendSms } from "@erp/core/notifications";

export const maxDuration = 60;

/**
 * Vercel Cron replacement for apps/worker's BullMQ "daily-summary" job —
 * see vercel.json for the schedule. Vercel sends "authorization: Bearer
 * $CRON_SECRET" on scheduled invocations; any other caller is rejected.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = new Date().toISOString().slice(0, 10);
  const emailTenants = await listTenantsForDailySummary();
  const smsTenants = await listTenantsWithSmsEnabled();

  const results = [];
  for (const tenant of emailTenants) {
    if (!tenant.ownerEmail) continue;
    const summary = await computeDailySummary(tenant.id, today);
    const { subject, html, text } = formatSummaryEmail(summary);
    const result = await sendEmail(tenant.ownerEmail, subject, html, text);
    results.push({ tenantId: tenant.id, channel: "email", ...result });
  }

  for (const tenant of smsTenants) {
    if (!tenant.ownerPhone) continue;
    const summary = await computeDailySummary(tenant.id, today);
    const message = formatSummarySms(summary);
    const result = await sendSms(tenant.ownerPhone, message);
    results.push({ tenantId: tenant.id, channel: "sms", ...result });
  }

  return NextResponse.json({ ok: true, results });
}
