"use server";

import { listBatchesForVariant } from "@erp/core/inventory";
import { requireSession } from "@/lib/session";

export async function getBatchesForVariantAction(productVariantId: string) {
  const { tenantId } = await requireSession();
  return listBatchesForVariant(tenantId, productVariantId);
}
