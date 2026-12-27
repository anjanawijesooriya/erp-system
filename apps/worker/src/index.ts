import { Worker } from "bullmq";
import { connection } from "./connection";
import { scheduleDailySummary } from "./queues/daily-summary";
import { scheduleRecycleBinPurge } from "./queues/recycle-bin-purge";
import { sendSms } from "./notifylk";
import { sendEmail } from "./email";
import {
  computeDailySummary,
  formatSummaryEmail,
  formatSummarySms,
  listTenantsForDailySummary,
  listTenantsWithSmsEnabled,
} from "@erp/core/reports";
import { purgeExpiredDeletedRecords } from "@erp/core/recycle-bin";

const maintenanceWorker = new Worker(
  "maintenance",
  async (job) => {
    console.log(`[maintenance] processing job ${job.name} (${job.id})`, job.data);
    if (job.name === "ping") {
      return { pong: true, at: new Date().toISOString() };
    }
  },
  { connection },
);

maintenanceWorker.on("completed", (job) => {
  console.log(`[maintenance] job ${job.id} completed`);
});

maintenanceWorker.on("failed", (job, err) => {
  console.error(`[maintenance] job ${job?.id} failed`, err);
});

/**
 * Daily owner summary (build-plan Phase 7). Email is the default channel —
 * every tenant always has an Owner user with an email address, and unlike
 * Notify.lk SMS it costs nothing at this volume. SMS only fires for tenants
 * that have separately opted in with an owner phone number. Fans out one
 * tenant at a time rather than batching, so one tenant's failure (bad
 * address, provider outage) doesn't stop the others.
 */
const dailySummaryWorker = new Worker(
  "daily-summary",
  async (job) => {
    const today = new Date().toISOString().slice(0, 10);
    const emailTenants = await listTenantsForDailySummary();
    const smsTenants = await listTenantsWithSmsEnabled();
    console.log(
      `[daily-summary] job ${job.id}: ${emailTenants.length} tenant(s) for email, ${smsTenants.length} for SMS`,
    );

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

    return results;
  },
  { connection },
);

dailySummaryWorker.on("completed", (job, result) => {
  console.log(`[daily-summary] job ${job.id} completed`, result);
});

dailySummaryWorker.on("failed", (job, err) => {
  console.error(`[daily-summary] job ${job?.id} failed`, err);
});

/** Hard-deletes every soft-deleted customer/supplier/product past the 30-day retention window — see recycle-bin's RETENTION_DAYS. */
const recycleBinPurgeWorker = new Worker(
  "recycle-bin-purge",
  async (job) => {
    const result = await purgeExpiredDeletedRecords();
    console.log(`[recycle-bin-purge] job ${job.id}: purged ${result.deletedCount} record(s)`);
    return result;
  },
  { connection },
);

recycleBinPurgeWorker.on("failed", (job, err) => {
  console.error(`[recycle-bin-purge] job ${job?.id} failed`, err);
});

console.log("Worker started, listening on queues: maintenance, daily-summary, recycle-bin-purge");

scheduleDailySummary().catch((err) => console.error("[daily-summary] failed to schedule repeat job", err));
scheduleRecycleBinPurge().catch((err) => console.error("[recycle-bin-purge] failed to schedule repeat job", err));

process.on("SIGTERM", async () => {
  await maintenanceWorker.close();
  await dailySummaryWorker.close();
  await recycleBinPurgeWorker.close();
  process.exit(0);
});
