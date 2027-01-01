"use server";

import { revalidatePath } from "next/cache";
import { createMultiOptionQuote, multiOptionQuoteInput } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

const MAX_OPTIONS = 4;

export async function createMultiOptionQuoteAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "multi_option_quotes");
  await assertCan(userId, PERMISSIONS.MULTI_OPTION_QUOTE_MANAGE);

  const options = [];
  for (let i = 0; i < MAX_OPTIONS; i++) {
    const label = formData.get(`optionLabel-${i}`);
    const price = formData.get(`optionPrice-${i}`);
    if (!label || !price) continue;
    options.push({ label, price, description: formData.get(`optionDescription-${i}`) || undefined });
  }

  const parsed = multiOptionQuoteInput.safeParse({
    customerId: formData.get("customerId"),
    title: formData.get("title"),
    options,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createMultiOptionQuote(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create quote" };
  }

  revalidatePath("/sales/multi-option-quotes");
  return {};
}
