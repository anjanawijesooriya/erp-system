import { NextRequest, NextResponse } from "next/server";
import { purgeExpiredDeletedRecords } from "@erp/core/recycle-bin";

export const maxDuration = 60;

/**
 * Cron replacement for apps/worker's BullMQ "recycle-bin-purge" job —
 * invoked by netlify/functions/recycle-bin-purge-cron.mts on the schedule
 * set there, which sends "authorization: Bearer $CRON_SECRET"; any other
 * caller is rejected.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await purgeExpiredDeletedRecords();
  return NextResponse.json({ ok: true, ...result });
}
