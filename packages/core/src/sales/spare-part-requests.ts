import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { sparePartRequests, serviceJobLines } from "@erp/db/schema";
import { postMovement } from "../inventory/movements";
import { getAccessibleWarehouseIds } from "../inventory/warehouses";

export const sparePartRequestInput = z.object({
  serviceJobId: z.string().uuid(),
  productVariantId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  requestedQty: z.coerce.number().positive(),
  technicianUserId: z.string().uuid().optional(),
  note: z.string().optional(),
});
export type SparePartRequestInput = z.infer<typeof sparePartRequestInput>;

/** `branchIds`: the caller's accessible branches; `null`/omitted means unrestricted. */
export async function listSparePartRequests(tenantId: string, branchIds?: string[] | null) {
  const rows = await db.query.sparePartRequests.findMany({
    where: eq(sparePartRequests.tenantId, tenantId),
    orderBy: desc(sparePartRequests.createdAt),
    with: { serviceJob: true, productVariant: true, warehouse: true, technician: true },
  });

  if (!branchIds) return rows;
  const accessibleWarehouseIds = new Set(await getAccessibleWarehouseIds(tenantId, branchIds));
  return rows.filter((r) => accessibleWarehouseIds.has(r.warehouseId));
}

export async function createSparePartRequest(tenantId: string, userId: string, input: SparePartRequestInput) {
  const [request] = await db
    .insert(sparePartRequests)
    .values({
      tenantId,
      serviceJobId: input.serviceJobId,
      productVariantId: input.productVariantId,
      warehouseId: input.warehouseId,
      requestedQty: input.requestedQty.toString(),
      technicianUserId: input.technicianUserId,
      note: input.note,
      createdByUserId: userId,
    })
    .returning();
  if (!request) throw new Error("Failed to create spare part request");
  return request;
}

export async function getSparePartRequest(tenantId: string, requestId: string) {
  return db.query.sparePartRequests.findFirst({
    where: and(eq(sparePartRequests.id, requestId), eq(sparePartRequests.tenantId, tenantId)),
  });
}

async function requireRequest(tenantId: string, requestId: string) {
  const existing = await db.query.sparePartRequests.findFirst({
    where: and(eq(sparePartRequests.id, requestId), eq(sparePartRequests.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Spare part request not found");
  return existing;
}

export async function approveSparePartRequest(tenantId: string, requestId: string) {
  const existing = await requireRequest(tenantId, requestId);
  if (existing.status !== "pending") throw new Error("Only a pending request can be approved");

  const [updated] = await db
    .update(sparePartRequests)
    .set({ status: "approved", updatedAt: new Date() })
    .where(eq(sparePartRequests.id, requestId))
    .returning();
  return updated;
}

export async function rejectSparePartRequest(tenantId: string, requestId: string) {
  const existing = await requireRequest(tenantId, requestId);
  if (existing.status !== "pending") throw new Error("Only a pending request can be rejected");

  const [updated] = await db
    .update(sparePartRequests)
    .set({ status: "rejected", updatedAt: new Date() })
    .where(eq(sparePartRequests.id, requestId))
    .returning();
  return updated;
}

/**
 * Store issues the approved part: posts a stock movement out at the
 * warehouse's current average cost, then charges it onto the service job as
 * a regular line (so it shows up in the job's existing parts/services total
 * and billing), at the unitPrice the store enters here.
 */
export async function issueSparePartRequest(tenantId: string, userId: string, requestId: string, unitPrice: number) {
  const existing = await requireRequest(tenantId, requestId);
  if (existing.status !== "approved") throw new Error("Only an approved request can be issued");

  return db.transaction(async (tx) => {
    await postMovement(tx, {
      tenantId,
      warehouseId: existing.warehouseId,
      productVariantId: existing.productVariantId,
      movementType: "material_issue_out",
      direction: "out",
      quantity: Number(existing.requestedQty),
      referenceType: "spare_part_request",
      referenceId: existing.id,
      createdByUserId: userId,
    });

    await tx.insert(serviceJobLines).values({
      serviceJobId: existing.serviceJobId,
      productVariantId: existing.productVariantId,
      description: "Spare part (store-issued)",
      qty: existing.requestedQty,
      unitPrice: unitPrice.toString(),
      technicianUserId: existing.technicianUserId,
    });

    const [updated] = await tx
      .update(sparePartRequests)
      .set({ status: "issued", updatedAt: new Date() })
      .where(eq(sparePartRequests.id, requestId))
      .returning();
    return updated;
  });
}
