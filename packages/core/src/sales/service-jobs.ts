import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { serviceJobs, serviceJobLines } from "@erp/db/schema";

export const serviceJobInput = z.object({
  customerId: z.string().uuid(),
  itemDescription: z.string().min(1),
  note: z.string().optional(),
});
export type ServiceJobInput = z.infer<typeof serviceJobInput>;

export const serviceJobLineInput = z.object({
  productVariantId: z.string().uuid().optional(),
  description: z.string().min(1),
  qty: z.coerce.number().positive().default(1),
  unitPrice: z.coerce.number().nonnegative().default(0),
  technicianUserId: z.string().uuid().optional(),
});
export type ServiceJobLineInput = z.infer<typeof serviceJobLineInput>;

export async function listServiceJobs(tenantId: string) {
  return db.query.serviceJobs.findMany({
    where: eq(serviceJobs.tenantId, tenantId),
    orderBy: desc(serviceJobs.createdAt),
    with: { customer: true, lines: { with: { productVariant: true, technician: true } } },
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

/** Charges a part or service against a job — the technician field matches AsipBook's per-line technician assignment, but the line stays plain qty×unitPrice (billing it onto an invoice is a separate, manual step, same as any other sales document). */
export async function addServiceJobLine(tenantId: string, jobId: string, input: ServiceJobLineInput) {
  const job = await db.query.serviceJobs.findFirst({
    where: and(eq(serviceJobs.id, jobId), eq(serviceJobs.tenantId, tenantId)),
  });
  if (!job) throw new Error("Service job not found");

  const [line] = await db
    .insert(serviceJobLines)
    .values({
      serviceJobId: jobId,
      productVariantId: input.productVariantId,
      description: input.description,
      qty: input.qty.toString(),
      unitPrice: input.unitPrice.toString(),
      technicianUserId: input.technicianUserId,
    })
    .returning();
  if (!line) throw new Error("Failed to add service job line");
  return line;
}

export async function removeServiceJobLine(tenantId: string, jobId: string, lineId: string) {
  const job = await db.query.serviceJobs.findFirst({
    where: and(eq(serviceJobs.id, jobId), eq(serviceJobs.tenantId, tenantId)),
  });
  if (!job) throw new Error("Service job not found");

  await db.delete(serviceJobLines).where(and(eq(serviceJobLines.id, lineId), eq(serviceJobLines.serviceJobId, jobId)));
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
