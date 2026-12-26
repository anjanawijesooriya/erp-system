import { and, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { customers, suppliers, products } from "@erp/db/schema";
import { setCustomerActive } from "../parties/customers";
import { setSupplierActive } from "../parties/suppliers";
import { setProductActive } from "../catalog/products";
import type { RecycleBinEntityType } from "./constants";

export * from "./constants";

export interface RecycleBinItem {
  entityType: RecycleBinEntityType;
  id: string;
  name: string;
  deletedAt: Date;
}

/**
 * Every soft-deleted (isActive = false) record across the entities that
 * support it — a single place to find and undo an accidental delete,
 * instead of having to remember which module and record to go restore.
 * Nothing here is ever hard-deleted; "deletedAt" is that row's updatedAt
 * at the point isActive was flipped off, which is the closest we track
 * without a dedicated timestamp column per table.
 */
export async function listDeletedRecords(tenantId: string): Promise<RecycleBinItem[]> {
  const [deletedCustomers, deletedSuppliers, deletedProducts] = await Promise.all([
    db.query.customers.findMany({ where: and(eq(customers.tenantId, tenantId), eq(customers.isActive, false)) }),
    db.query.suppliers.findMany({ where: and(eq(suppliers.tenantId, tenantId), eq(suppliers.isActive, false)) }),
    db.query.products.findMany({ where: and(eq(products.tenantId, tenantId), eq(products.isActive, false)) }),
  ]);

  const items: RecycleBinItem[] = [
    ...deletedCustomers.map((c) => ({ entityType: "customer" as const, id: c.id, name: c.name, deletedAt: c.updatedAt })),
    ...deletedSuppliers.map((s) => ({ entityType: "supplier" as const, id: s.id, name: s.name, deletedAt: s.updatedAt })),
    ...deletedProducts.map((p) => ({ entityType: "product" as const, id: p.id, name: p.name, deletedAt: p.updatedAt })),
  ];

  return items.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());
}

export async function restoreRecord(tenantId: string, entityType: RecycleBinEntityType, id: string) {
  if (entityType === "customer") return setCustomerActive(tenantId, id, true);
  if (entityType === "supplier") return setSupplierActive(tenantId, id, true);
  return setProductActive(tenantId, id, true);
}
