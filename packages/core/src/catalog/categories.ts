import { and, asc, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { productCategories } from "@erp/db/schema";

export async function listCategories(tenantId: string, onlyActive = true) {
  return db.query.productCategories.findMany({
    where: onlyActive
      ? and(eq(productCategories.tenantId, tenantId), eq(productCategories.isActive, true))
      : eq(productCategories.tenantId, tenantId),
    orderBy: [asc(productCategories.sortOrder), asc(productCategories.name)],
  });
}

export async function createCategory(tenantId: string, name: string) {
  const [row] = await db.insert(productCategories).values({ tenantId, name }).returning();
  if (!row) throw new Error("Failed to create category");
  return row;
}

export async function setCategoryActive(tenantId: string, categoryId: string, isActive: boolean) {
  const [row] = await db
    .update(productCategories)
    .set({ isActive })
    .where(and(eq(productCategories.id, categoryId), eq(productCategories.tenantId, tenantId)))
    .returning();
  if (!row) throw new Error("Category not found");
  return row;
}
