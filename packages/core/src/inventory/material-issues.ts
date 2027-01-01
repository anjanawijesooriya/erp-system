import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { materialIssues, materialIssueLines } from "@erp/db/schema";
import { postMovement } from "./movements";
import { getAccessibleWarehouseIds } from "./warehouses";

export const materialIssueInput = z.object({
  projectId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  warehouseId: z.string().uuid(),
  note: z.string().optional(),
});
export type MaterialIssueInput = z.infer<typeof materialIssueInput>;

export const materialIssueLineInput = z.object({
  productVariantId: z.string().uuid(),
  qty: z.coerce.number().positive(),
  unitCost: z.coerce.number().nonnegative(),
});
export type MaterialIssueLineInput = z.infer<typeof materialIssueLineInput>;

/** `branchIds`: the caller's accessible branches; `null`/omitted means unrestricted. */
export async function listMaterialIssues(tenantId: string, branchIds?: string[] | null) {
  const rows = await db.query.materialIssues.findMany({
    where: eq(materialIssues.tenantId, tenantId),
    orderBy: desc(materialIssues.createdAt),
    with: { project: true, customer: true, warehouse: true, lines: { with: { productVariant: true } } },
  });

  if (!branchIds) return rows;
  const accessibleWarehouseIds = new Set(await getAccessibleWarehouseIds(tenantId, branchIds));
  return rows.filter((i) => accessibleWarehouseIds.has(i.warehouseId));
}

export async function getMaterialIssue(tenantId: string, issueId: string) {
  return db.query.materialIssues.findFirst({
    where: and(eq(materialIssues.id, issueId), eq(materialIssues.tenantId, tenantId)),
  });
}

export async function createMaterialIssue(tenantId: string, userId: string, input: MaterialIssueInput) {
  const [issue] = await db
    .insert(materialIssues)
    .values({
      tenantId,
      projectId: input.projectId,
      customerId: input.customerId,
      warehouseId: input.warehouseId,
      note: input.note,
      createdByUserId: userId,
    })
    .returning();
  if (!issue) throw new Error("Failed to create material issue");
  return issue;
}

/** Each line posts a stock movement out of the issue's warehouse immediately — same timing as a delivery or stock adjustment. */
export async function addMaterialIssueLine(tenantId: string, userId: string, issueId: string, input: MaterialIssueLineInput) {
  const issue = await db.query.materialIssues.findFirst({
    where: and(eq(materialIssues.id, issueId), eq(materialIssues.tenantId, tenantId)),
  });
  if (!issue) throw new Error("Material issue not found");

  return db.transaction(async (tx) => {
    const [line] = await tx
      .insert(materialIssueLines)
      .values({
        materialIssueId: issueId,
        productVariantId: input.productVariantId,
        qty: input.qty.toString(),
        unitCost: input.unitCost.toString(),
      })
      .returning();
    if (!line) throw new Error("Failed to add line");

    await postMovement(tx, {
      tenantId,
      warehouseId: issue.warehouseId,
      productVariantId: input.productVariantId,
      movementType: "material_issue_out",
      direction: "out",
      quantity: input.qty,
      referenceType: "material_issue",
      referenceId: issueId,
      createdByUserId: userId,
    });

    return line;
  });
}

/** Tracking-only — doesn't auto-generate or link an invoice. */
export async function setMaterialIssueStatus(
  tenantId: string,
  issueId: string,
  status: "partially_invoiced" | "fully_invoiced",
) {
  const existing = await db.query.materialIssues.findFirst({
    where: and(eq(materialIssues.id, issueId), eq(materialIssues.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Material issue not found");

  const [updated] = await db.update(materialIssues).set({ status }).where(eq(materialIssues.id, issueId)).returning();
  return updated;
}
