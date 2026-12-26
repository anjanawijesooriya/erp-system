import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { serviceJobs } from "@erp/db/schema";

export const serviceJobInput = z.object({
  customerId: z.string().uuid(),
  itemDescription: z.string().min(1),
  note: z.string().optional(),
});
export type ServiceJobInput = z.infer<typeof serviceJobInput>;

export async function listServiceJobs(tenantId: string) {
  return db.query.serviceJobs.findMany({
    where: eq(serviceJobs.tenantId, tenantId),
    orderBy: desc(serviceJobs.createdAt),
    with: { customer: true },
  });
}

export async function createServiceJob(
  tenantId: string,
  input: ServiceJobInput,
  customFieldValues?: Record<string, string | number>,
) {
  const [job] = await db
    .insert(serviceJobs)
    .values({
      tenantId,
      customerId: input.customerId,
      itemDescription: input.itemDescription,
      note: input.note,
      customFieldValues: customFieldValues ?? {},
    })
    .returning();
  if (!job) throw new Error("Failed to create service job");
  return job;
}

export async function setServiceJobStatus(
  tenantId: string,
  jobId: string,
  status: "in_progress" | "completed" | "cancelled",
) {
  const existing = await db.query.serviceJobs.findFirst({
    where: and(eq(serviceJobs.id, jobId), eq(serviceJobs.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Service job not found");

  const [updated] = await db
    .update(serviceJobs)
    .set({ status, updatedAt: new Date() })
    .where(eq(serviceJobs.id, jobId))
    .returning();
  return updated;
}
