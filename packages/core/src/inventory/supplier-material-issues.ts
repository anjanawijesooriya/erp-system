import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { supplierMaterialIssues, supplierMaterialIssueLines } from "@erp/db/schema";
import { postMovement } from "./movements";
import { getAccessibleWarehouseIds } from "./warehouses";

export const supplierMaterialIssueInput = z.object({
  supplierId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  note: z.string().optional(),
});
export type SupplierMaterialIssueInput = z.infer<typeof supplierMaterialIssueInput>;

export const supplierMaterialIssueLineInput = z.object({
  productVariantId: z.string().uuid(),
  qty: z.coerce.number().positive(),
  unitCost: z.coerce.number().nonnegative(),
});
export type SupplierMaterialIssueLineInput = z.infer<typeof supplierMaterialIssueLineInput>;

/** `branchIds`: the caller's accessible branches; `null`/omitted means unrestricted. */
export async function listSupplierMaterialIssues(tenantId: string, branchIds?: string[] | null) {
  const rows = await db.query.supplierMaterialIssues.findMany({
    where: eq(supplierMaterialIssues.tenantId, tenantId),
    orderBy: desc(supplierMaterialIssues.createdAt),
    with: { supplier: true, warehouse: true, lines: { with: { productVariant: true } } },
  });

  if (!branchIds) return rows;
  const accessibleWarehouseIds = new Set(await getAccessibleWarehouseIds(tenantId, branchIds));
  return rows.filter((i) => accessibleWarehouseIds.has(i.warehouseId));
}

export async function getSupplierMaterialIssue(tenantId: string, issueId: string) {
  return db.query.supplierMaterialIssues.findFirst({
    where: and(eq(supplierMaterialIssues.id, issueId), eq(supplierMaterialIssues.tenantId, tenantId)),
  });
}

export async function createSupplierMaterialIssue(tenantId: string, userId: string, input: SupplierMaterialIssueInput) {
  const [issue] = await db
    .insert(supplierMaterialIssues)
    .values({
      tenantId,
      supplierId: input.supplierId,
      warehouseId: input.warehouseId,
      note: input.note,
      createdByUserId: userId,
    })
    .returning();
  if (!issue) throw new Error("Failed to create supplier material issue");
  return issue;
}

/** Each line posts a stock movement out of the issue's warehouse immediately, same as a material issue. Settling the issued value against the supplier's finished-goods GRN cost is a manual step on the GRN, not automated here. */
export async function addSupplierMaterialIssueLine(
  tenantId: string,
  userId: string,
  issueId: string,
  input: SupplierMaterialIssueLineInput,
) {
  const issue = await db.query.supplierMaterialIssues.findFirst({
    where: and(eq(supplierMaterialIssues.id, issueId), eq(supplierMaterialIssues.tenantId, tenantId)),
  });
  if (!issue) throw new Error("Supplier material issue not found");

  return db.transaction(async (tx) => {
    const [line] = await tx
      .insert(supplierMaterialIssueLines)
      .values({
        supplierMaterialIssueId: issueId,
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
      referenceType: "supplier_material_issue",
      referenceId: issueId,
      createdByUserId: userId,
    });

    return line;
  });
}

export async function setSupplierMaterialIssueStatus(
  tenantId: string,
  issueId: string,
  status: "partially_settled" | "fully_settled" | "cancelled",
) {
  const existing = await db.query.supplierMaterialIssues.findFirst({
    where: and(eq(supplierMaterialIssues.id, issueId), eq(supplierMaterialIssues.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Supplier material issue not found");

  const [updated] = await db
    .update(supplierMaterialIssues)
    .set({ settlementStatus: status })
    .where(eq(supplierMaterialIssues.id, issueId))
    .returning();
  return updated;
}
