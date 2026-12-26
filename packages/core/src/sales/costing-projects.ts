import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { costingProjects } from "@erp/db/schema";

export const costingProjectInput = z.object({
  name: z.string().min(1),
  customerId: z.string().uuid().optional(),
  budget: z.coerce.number().positive().optional(),
});
export type CostingProjectInput = z.infer<typeof costingProjectInput>;

export async function listCostingProjects(tenantId: string) {
  return db.query.costingProjects.findMany({
    where: eq(costingProjects.tenantId, tenantId),
    orderBy: (p, { desc }) => [desc(p.createdAt)],
    with: { customer: true },
  });
}

export async function createCostingProject(tenantId: string, input: CostingProjectInput) {
  const [project] = await db
    .insert(costingProjects)
    .values({
      tenantId,
      name: input.name,
      customerId: input.customerId,
      budget: input.budget?.toString(),
    })
    .returning();
  if (!project) throw new Error("Failed to create project");
  return project;
}

export async function setCostingProjectStatus(tenantId: string, projectId: string, status: "active" | "closed") {
  const existing = await db.query.costingProjects.findFirst({
    where: and(eq(costingProjects.id, projectId), eq(costingProjects.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Project not found");

  const [updated] = await db
    .update(costingProjects)
    .set({ status, updatedAt: new Date() })
    .where(eq(costingProjects.id, projectId))
    .returning();
  return updated;
}
