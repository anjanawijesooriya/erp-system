import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { estimates } from "@erp/db/schema";

export const estimateInput = z.object({
  customerId: z.string().uuid(),
  description: z.string().min(1),
  amount: z.coerce.number().positive(),
});
export type EstimateInput = z.infer<typeof estimateInput>;

export async function listEstimates(tenantId: string) {
  return db.query.estimates.findMany({
    where: eq(estimates.tenantId, tenantId),
    orderBy: desc(estimates.createdAt),
    with: { customer: true },
  });
}

export async function createEstimate(tenantId: string, input: EstimateInput) {
  const [estimate] = await db
    .insert(estimates)
    .values({ tenantId, customerId: input.customerId, description: input.description, amount: input.amount.toString() })
    .returning();
  if (!estimate) throw new Error("Failed to create estimate");
  return estimate;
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
