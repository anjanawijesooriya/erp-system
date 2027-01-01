import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { multiOptionQuoteOptions, multiOptionQuotes } from "@erp/db/schema";

export const multiOptionQuoteInput = z.object({
  customerId: z.string().uuid(),
  title: z.string().min(1),
  options: z
    .array(z.object({ label: z.string().min(1), price: z.coerce.number().positive(), description: z.string().optional() }))
    .min(2, "Offer at least 2 options"),
});
export type MultiOptionQuoteInput = z.infer<typeof multiOptionQuoteInput>;

export async function listMultiOptionQuotes(tenantId: string) {
  return db.query.multiOptionQuotes.findMany({
    where: eq(multiOptionQuotes.tenantId, tenantId),
    orderBy: (q, { desc }) => [desc(q.createdAt)],
    with: { customer: true, options: true },
  });
}

export async function createMultiOptionQuote(tenantId: string, input: MultiOptionQuoteInput) {
  return db.transaction(async (tx) => {
    const [quote] = await tx
      .insert(multiOptionQuotes)
      .values({ tenantId, customerId: input.customerId, title: input.title })
      .returning();
    if (!quote) throw new Error("Failed to create quote");

    for (const option of input.options) {
      await tx.insert(multiOptionQuoteOptions).values({
        quoteId: quote.id,
        label: option.label,
        price: option.price.toString(),
        description: option.description,
      });
    }

    return quote;
  });
}
