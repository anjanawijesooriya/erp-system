import { and, eq, lt } from "drizzle-orm";
import { db } from "@erp/db";
import { customers, suppliers, products } from "@erp/db/schema";
import { setCustomerActive } from "../parties/customers";
import { setSupplierActive } from "../parties/suppliers";
import { setProductActive } from "../catalog/products";
import type { RecycleBinEntityType } from "./constants";

export * from "./constants";
export * from "./guard";

const RETENTION_DAYS = 30;

export interface RecycleBinItem {
  entityType: RecycleBinEntityType;
  id: string;
  name: string;
  deletedAt: Date;
  deletedByName: string | null;
  expiresAt: Date;
}

/**
 * Every soft-deleted (isActive = false) record across the entities that
 * support it — a single place to find and undo an accidental delete,
 * instead of having to remember which module and record to go restore.
 * "deletedAt" is that row's updatedAt at the point isActive was flipped
 * off, which is the closest we track without a dedicated timestamp column
 * per table. "expiresAt" is purely informational (see RETENTION_DAYS) —
 * actual auto-purge runs in apps/worker's recycle-bin-purge job.
 */
export async function listDeletedRecords(tenantId: string): Promise<RecycleBinItem[]> {
  const [deletedCustomers, deletedSuppliers, deletedProducts] = await Promise.all([
    db.query.customers.findMany({ where: and(eq(customers.tenantId, tenantId), eq(customers.isActive, false)) }),
    db.query.suppliers.findMany({ where: and(eq(suppliers.tenantId, tenantId), eq(suppliers.isActive, false)) }),
    db.query.products.findMany({ where: and(eq(products.tenantId, tenantId), eq(products.isActive, false)) }),
  ]);

  const deletedByIds = [...deletedCustomers, ...deletedSuppliers, ...deletedProducts]
    .map((r) => r.deletedByUserId)
    .filter((id): id is string => !!id);
  const deletedByUsers = deletedByIds.length
    ? await db.query.users.findMany({ where: (u, { inArray }) => inArray(u.id, deletedByIds) })
    : [];
  const nameFor = (userId: string | null) => (userId ? (deletedByUsers.find((u) => u.id === userId)?.name ?? null) : null);
  const expiresAt = (deletedAt: Date) => new Date(deletedAt.getTime() + RETENTION_DAYS * 24 * 60 * 60 * 1000);

  const items: RecycleBinItem[] = [
    ...deletedCustomers.map((c) => ({
      entityType: "customer" as const,
      id: c.id,
      name: c.name,
      deletedAt: c.updatedAt,
      deletedByName: nameFor(c.deletedByUserId),
      expiresAt: expiresAt(c.updatedAt),
    })),
    ...deletedSuppliers.map((s) => ({
      entityType: "supplier" as const,
      id: s.id,
      name: s.name,
      deletedAt: s.updatedAt,
      deletedByName: nameFor(s.deletedByUserId),
      expiresAt: expiresAt(s.updatedAt),
    })),
    ...deletedProducts.map((p) => ({
      entityType: "product" as const,
      id: p.id,
      name: p.name,
      deletedAt: p.updatedAt,
      deletedByName: nameFor(p.deletedByUserId),
      expiresAt: expiresAt(p.updatedAt),
    })),
  ];

  return items.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());
}

export async function restoreRecord(tenantId: string, entityType: RecycleBinEntityType, id: string) {
  if (entityType === "customer") return setCustomerActive(tenantId, id, true);
  if (entityType === "supplier") return setSupplierActive(tenantId, id, true);
  return setProductActive(tenantId, id, true);
}

/**
 * Permanently deletes one soft-deleted record — used by the recycle bin's
 * per-row "Delete permanently" and by "Empty Recycle Bin" (which just calls
 * this for every item). A record still referenced elsewhere (invoices, stock
 * movements, etc.) has its FK constraints set to RESTRICT, so this throws
 * for those rather than silently cascading.
 */
export async function hardDeleteRecord(tenantId: string, entityType: RecycleBinEntityType, id: string) {
  if (entityType === "customer") {
    await db.delete(customers).where(and(eq(customers.id, id), eq(customers.tenantId, tenantId), eq(customers.isActive, false)));
  } else if (entityType === "supplier") {
    await db.delete(suppliers).where(and(eq(suppliers.id, id), eq(suppliers.tenantId, tenantId), eq(suppliers.isActive, false)));
  } else {
    await db.delete(products).where(and(eq(products.id, id), eq(products.tenantId, tenantId), eq(products.isActive, false)));
  }
}

/** "Empty Recycle Bin" — permanently removes every currently soft-deleted record it can; anything still referenced by other records is left in place and reported back. */
export async function emptyRecycleBin(tenantId: string) {
  const items = await listDeletedRecords(tenantId);
  let deletedCount = 0;
  const kept: RecycleBinItem[] = [];
  for (const item of items) {
    try {
      await hardDeleteRecord(tenantId, item.entityType, item.id);
      deletedCount++;
    } catch {
      kept.push(item);
    }
  }
  return { deletedCount, keptCount: kept.length };
}

/**
 * Cross-tenant auto-purge — hard-deletes every soft-deleted record past its
 * RETENTION_DAYS cutoff, same best-effort semantics as emptyRecycleBin (a
 * still-referenced record is skipped, not forced). Run daily from the worker
 * (see apps/worker's recycle-bin-purge queue) — see tenants.recycleBinEnabled
 * for turning soft-delete off entirely instead.
 */
export async function purgeExpiredDeletedRecords() {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const allTenants = await db.query.tenants.findMany();
  let deletedCount = 0;
  for (const tenant of allTenants) {
    const [expiredCustomers, expiredSuppliers, expiredProducts] = await Promise.all([
      db.query.customers.findMany({ where: and(eq(customers.tenantId, tenant.id), eq(customers.isActive, false), lt(customers.updatedAt, cutoff)) }),
      db.query.suppliers.findMany({ where: and(eq(suppliers.tenantId, tenant.id), eq(suppliers.isActive, false), lt(suppliers.updatedAt, cutoff)) }),
      db.query.products.findMany({ where: and(eq(products.tenantId, tenant.id), eq(products.isActive, false), lt(products.updatedAt, cutoff)) }),
    ]);
    const expired = [
      ...expiredCustomers.map((c) => ({ entityType: "customer" as const, id: c.id })),
      ...expiredSuppliers.map((s) => ({ entityType: "supplier" as const, id: s.id })),
      ...expiredProducts.map((p) => ({ entityType: "product" as const, id: p.id })),
    ];
    for (const item of expired) {
      try {
        await hardDeleteRecord(tenant.id, item.entityType, item.id);
        deletedCount++;
      } catch {
        // still referenced elsewhere — leave it, same as emptyRecycleBin
      }
    }
  }
  return { deletedCount };
}
