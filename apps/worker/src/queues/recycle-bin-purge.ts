import { Queue } from "bullmq";
import { connection } from "../connection";

export const recycleBinPurgeQueue = new Queue("recycle-bin-purge", { connection });

/** Schedules the repeatable daily purge job — call once at worker startup. */
export async function scheduleRecycleBinPurge() {
  await recycleBinPurgeQueue.add(
    "run",
    {},
    {
      repeat: { pattern: "0 2 * * *" }, // 2am every day, server timezone
      jobId: "recycle-bin-purge-schedule",
    },
  );
}
