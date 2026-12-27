import { eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants } from "@erp/db/schema";

export class RecycleBinDisabledError extends Error {
  constructor() {
    super("Deleting is turned off for this tenant — turn the recycle bin back on in Settings to delete records.");
    this.name = "RecycleBinDisabledError";
  }
}

/** Called before any soft-delete (customer/supplier/product) — see tenants.recycleBinEnabled. */
export async function assertRecycleBinEnabled(tenantId: string) {
  const tenant = await db.query.tenants.findFirst({ where: eq(tenants.id, tenantId) });
  if (tenant && !tenant.recycleBinEnabled) throw new RecycleBinDisabledError();
}
