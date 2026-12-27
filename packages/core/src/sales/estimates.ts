import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { estimates, estimateLines } from "@erp/db/schema";

export const estimateInput = z.object({
  customerId: z.string().uuid(),
  branchId: z.string().uuid().optional(),
  description: z.string().min(1),
  amount: z.coerce.number().positive(),
  insuranceCompany: z.string().optional(),
});
export type EstimateInput = z.infer<typeof estimateInput>;

export const estimateLineInput = z.object({
  description: z.string().min(1),
  qty: z.coerce.number().positive().default(1),
  unitPrice: z.coerce.number().nonnegative().default(0),
});
export type EstimateLineInput = z.infer<typeof estimateLineInput>;

export async function listEstimates(tenantId: string, branchId?: string) {
  return db.query.estimates.findMany({
    where: branchId
      ? and(eq(estimates.tenantId, tenantId), eq(estimates.branchId, branchId))
      : eq(estimates.tenantId, tenantId),
    orderBy: desc(estimates.createdAt),
    with: { customer: true, lines: true },
  });
}

export async function createEstimate(tenantId: string, input: EstimateInput) {
  const [estimate] = await db
    .insert(estimates)
    .values({
      tenantId,
      customerId: input.customerId,
      branchId: input.branchId,
      description: input.description,
      amount: input.amount.toString(),
      insuranceCompany: input.insuranceCompany,
    })
    .returning();
  if (!estimate) throw new Error("Failed to create estimate");
  return estimate;
}

/** Itemized repair/part detail under an estimate — informational, like a service job's charged lines; the estimate's own `amount` stays the quoted total. */
export async function addEstimateLine(tenantId: string, estimateId: string, input: EstimateLineInput) {
  const estimate = await db.query.estimates.findFirst({
    where: and(eq(estimates.id, estimateId), eq(estimates.tenantId, tenantId)),
  });
  if (!estimate) throw new Error("Estimate not found");

  const [line] = await db
    .insert(estimateLines)
    .values({
      estimateId,
      description: input.description,
      qty: input.qty.toString(),
      unitPrice: input.unitPrice.toString(),
    })
    .returning();
  if (!line) throw new Error("Failed to add estimate line");
  return line;
}

export async function removeEstimateLine(tenantId: string, estimateId: string, lineId: string) {
  const estimate = await db.query.estimates.findFirst({
    where: and(eq(estimates.id, estimateId), eq(estimates.tenantId, tenantId)),
  });
  if (!estimate) throw new Error("Estimate not found");

  await db.delete(estimateLines).where(and(eq(estimateLines.id, lineId), eq(estimateLines.estimateId, estimateId)));
}

export async function setEstimateStatus(tenantId: string, estimateId: string, status: "approved" | "rejected") {
  const existing = await db.query.estimates.findFirst({
    where: and(eq(estimates.id, estimateId), eq(estimates.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Estimate not found");
  if (existing.status !== "draft") throw new Error("Only a draft estimate can be approved or rejected");

  const [updated] = await db
    .update(estimates)
    .set({ status, updatedAt: new Date() })
    .where(eq(estimates.id, estimateId))
    .returning();
  return updated;
}
