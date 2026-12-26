"use server";

import { revalidatePath } from "next/cache";
import { restoreRecord, RECYCLE_BIN_ENTITY_TYPES } from "@erp/core/recycle-bin";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

const ENTITY_TYPE_ROUTES: Record<string, string> = {
  customer: "/customers",
  supplier: "/suppliers",
  product: "/products",
};

export async function restoreRecordAction(entityType: string, id: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE);

  if (!RECYCLE_BIN_ENTITY_TYPES.includes(entityType as (typeof RECYCLE_BIN_ENTITY_TYPES)[number])) {
    return { error: "Invalid entity type" };
  }

  try {
    await restoreRecord(tenantId, entityType as (typeof RECYCLE_BIN_ENTITY_TYPES)[number], id);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to restore" };
  }

  revalidatePath("/settings/recycle-bin");
  if (ENTITY_TYPE_ROUTES[entityType]) revalidatePath(ENTITY_TYPE_ROUTES[entityType]!);
  return {};
}
