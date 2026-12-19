"use server";

import { revalidatePath } from "next/cache";
import { manualJournalInput, postManualJournalEntryAsAccountant } from "@erp/core/accounting";
import { requireAccountantSession } from "@/lib/accountant-session";

export async function postManualJournalAsAccountantAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const session = await requireAccountantSession();

  const tenantId = String(formData.get("tenantId") ?? "");
  if (!tenantId) return { error: "Missing company." };

  const linesRaw = formData.get("lines");
  let lines: unknown;
  try {
    lines = JSON.parse(typeof linesRaw === "string" ? linesRaw : "[]");
  } catch {
    return { error: "Invalid line data." };
  }

  const parsed = manualJournalInput.safeParse({
    branchId: formData.get("branchId"),
    entryDate: formData.get("entryDate"),
    memo: formData.get("memo") || undefined,
    lines,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await postManualJournalEntryAsAccountant(tenantId, session.accountantId, session.email, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to post journal entry" };
  }

  revalidatePath(`/accountant/${tenantId}`);
  return {};
}
