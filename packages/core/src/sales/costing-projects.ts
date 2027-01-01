import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { costingProjects, salesInvoices, materialIssues, materialIssueLines } from "@erp/db/schema";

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

/**
 * Actual-vs-budget rollup for every project: revenue from invoices tagged
 * to it, cost from both manual expenses tagged to it (via the journal
 * entry's own projectId — see postJournalEntry/recordExpense) and material
 * issued against it. No single table has all three, so each is its own
 * grouped query, merged here rather than one query across tenant-scoped
 * joins of different shapes.
 */
export async function listCostingProjectsWithActuals(tenantId: string) {
  const projects = await listCostingProjects(tenantId);
  if (projects.length === 0) return [];

  const revenueRows = await db
    .select({ projectId: salesInvoices.projectId, revenue: sql<string>`coalesce(sum(${salesInvoices.totalAmount}), 0)` })
    .from(salesInvoices)
    .where(and(eq(salesInvoices.tenantId, tenantId), sql`${salesInvoices.projectId} is not null`, sql`${salesInvoices.status} <> 'cancelled'`))
    .groupBy(salesInvoices.projectId);
  const revenueByProject = new Map(revenueRows.map((r) => [r.projectId as string, Number(r.revenue)]));

  // Joins to journal_entry_lines for the actual amount — recordExpense always
  // posts exactly one debit line per entry (the expense amount itself).
  const expenseLineRows = (await db.execute(sql`
    select je.project_id, coalesce(sum(jel.debit), 0) as expense
    from journal_entries je
    join journal_entry_lines jel on jel.journal_entry_id = je.id
    where je.tenant_id = ${tenantId} and je.project_id is not null and je.reference_type = 'expense'
    group by je.project_id
  `)) as unknown as { project_id: string; expense: string }[];
  const expenseByProject = new Map(expenseLineRows.map((r) => [r.project_id, Number(r.expense)]));

  const materialRows = await db
    .select({
      projectId: materialIssues.projectId,
      cost: sql<string>`coalesce(sum(${materialIssueLines.qty} * ${materialIssueLines.unitCost}), 0)`,
    })
    .from(materialIssueLines)
    .innerJoin(materialIssues, eq(materialIssues.id, materialIssueLines.materialIssueId))
    .where(and(eq(materialIssues.tenantId, tenantId), sql`${materialIssues.projectId} is not null`))
    .groupBy(materialIssues.projectId);
  const materialByProject = new Map(materialRows.map((r) => [r.projectId as string, Number(r.cost)]));

  return projects.map((p) => {
    const revenue = revenueByProject.get(p.id) ?? 0;
    const expenseCost = expenseByProject.get(p.id) ?? 0;
    const materialCost = materialByProject.get(p.id) ?? 0;
    const actualCost = expenseCost + materialCost;
    return {
      ...p,
      revenue,
      expenseCost,
      materialCost,
      actualCost,
      margin: revenue - actualCost,
      budgetRemaining: p.budget ? Number(p.budget) - actualCost : null,
    };
  });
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
