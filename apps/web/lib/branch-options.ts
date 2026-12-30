import { and, eq, inArray } from "drizzle-orm";
import { db } from "@erp/db";
import { branches } from "@erp/db/schema";

/** `branchIds`: the caller's accessible branches; `null`/omitted means unrestricted. */
export async function getBranchOptions(tenantId: string, branchIds?: string[] | null) {
  return db.query.branches.findMany({
    where: and(eq(branches.tenantId, tenantId), branchIds ? inArray(branches.id, branchIds) : undefined),
  });
}
