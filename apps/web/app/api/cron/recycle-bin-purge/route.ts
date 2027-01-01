import { NextRequest, NextResponse } from "next/server";
import { purgeExpiredDeletedRecords } from "@erp/core/recycle-bin";

export const maxDuration = 60;

/**
 * Vercel Cron replacement for apps/worker's BullMQ "recycle-bin-purge" job —
 * see vercel.json for the schedule. Vercel sends "authorization: Bearer
 * $CRON_SECRET" on scheduled invocations; any other caller is rejected.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await purgeExpiredDeletedRecords();
  return NextResponse.json({ ok: true, ...result });
}
