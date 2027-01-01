import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { loyaltyLedgerEntries } from "@erp/db/schema";

export const loyaltyEntryInput = z.object({
  customerId: z.string().uuid(),
  type: z.enum(["earn", "redeem"]),
  points: z.coerce.number().int().positive(),
  note: z.string().optional(),
});
export type LoyaltyEntryInput = z.infer<typeof loyaltyEntryInput>;

export async function listLoyaltyLedger(tenantId: string) {
  return db.query.loyaltyLedgerEntries.findMany({
    where: eq(loyaltyLedgerEntries.tenantId, tenantId),
    orderBy: desc(loyaltyLedgerEntries.createdAt),
    with: { customer: true },
  });
}

export async function getCustomerLoyaltyBalance(tenantId: string, customerId: string) {
  const entries = await db.query.loyaltyLedgerEntries.findMany({
    where: eq(loyaltyLedgerEntries.tenantId, tenantId),
  });
  return entries
    .filter((e) => e.customerId === customerId)
    .reduce((sum, e) => sum + (e.type === "earn" ? e.points : -e.points), 0);
}

export async function recordLoyaltyEntry(tenantId: string, input: LoyaltyEntryInput) {
  if (input.type === "redeem") {
    const balance = await getCustomerLoyaltyBalance(tenantId, input.customerId);
    if (input.points > balance) throw new Error(`Customer only has ${balance} points available`);
  }

  const [entry] = await db
    .insert(loyaltyLedgerEntries)
    .values({ tenantId, customerId: input.customerId, type: input.type, points: input.points, note: input.note })
    .returning();
  if (!entry) throw new Error("Failed to record loyalty entry");
  return entry;
}
