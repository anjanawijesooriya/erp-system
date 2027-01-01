import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { serviceJobs, serviceJobLines, serviceJobEquipment } from "@erp/db/schema";

export const serviceJobInput = z.object({
  customerId: z.string().uuid(),
  branchId: z.string().uuid().optional(),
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

export const serviceJobEquipmentInput = z.object({
  productName: z.string().min(1),
  brand: z.string().optional(),
  model: z.string().optional(),
  serialNo: z.string().optional(),
  warrantyNo: z.string().optional(),
  defectType: z.string().optional(),
  remarks: z.string().optional(),
});
export type ServiceJobEquipmentInput = z.infer<typeof serviceJobEquipmentInput>;

export async function listServiceJobs(tenantId: string, branchId?: string) {
  return db.query.serviceJobs.findMany({
    where: branchId
      ? and(eq(serviceJobs.tenantId, tenantId), eq(serviceJobs.branchId, branchId))
      : eq(serviceJobs.tenantId, tenantId),
    orderBy: desc(serviceJobs.createdAt),
    with: {
      customer: true,
      lines: { with: { productVariant: true, technician: true } },
      equipment: true,
    },
  });
}

export async function getServiceJob(tenantId: string, jobId: string) {
  return db.query.serviceJobs.findFirst({
    where: and(eq(serviceJobs.id, jobId), eq(serviceJobs.tenantId, tenantId)),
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
      branchId: input.branchId,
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

/** Equipment the customer brought in for diagnostic/repair — matches AsipBook's per-item intake table (brand/model/serial/warranty/defect), separate from the job's own one-line itemDescription. */
export async function addServiceJobEquipment(tenantId: string, jobId: string, input: ServiceJobEquipmentInput) {
  const job = await db.query.serviceJobs.findFirst({
    where: and(eq(serviceJobs.id, jobId), eq(serviceJobs.tenantId, tenantId)),
  });
  if (!job) throw new Error("Service job not found");

  const [row] = await db
    .insert(serviceJobEquipment)
    .values({ serviceJobId: jobId, ...input })
    .returning();
  if (!row) throw new Error("Failed to add equipment");
  return row;
}

export async function removeServiceJobEquipment(tenantId: string, jobId: string, equipmentId: string) {
  const job = await db.query.serviceJobs.findFirst({
    where: and(eq(serviceJobs.id, jobId), eq(serviceJobs.tenantId, tenantId)),
  });
  if (!job) throw new Error("Service job not found");

  await db
    .delete(serviceJobEquipment)
    .where(and(eq(serviceJobEquipment.id, equipmentId), eq(serviceJobEquipment.serviceJobId, jobId)));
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
