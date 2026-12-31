"use server";

import { revalidatePath } from "next/cache";
import { getIssue, issueInput, reportIssue, updateIssueStatus } from "@erp/core/pilot";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function reportIssueAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.ISSUE_REPORT, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const parsed = issueInput.safeParse({
    branchId: formData.get("branchId") || undefined,
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    severity: formData.get("severity") || "medium",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  await reportIssue(tenantId, userId, parsed.data);
  revalidatePath("/pilot/issues");
  return {};
}

export async function updateIssueStatusAction(issueId: string, status: "open" | "closed"): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  const existing = await getIssue(tenantId, issueId);
  if (!existing) return { error: "Issue not found" };
  try {
    await assertCan(userId, PERMISSIONS.ISSUE_MANAGE, { branchId: existing.branchId ?? undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }
  try {
    await updateIssueStatus(tenantId, issueId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update issue" };
  }
  revalidatePath("/pilot/issues");
  return {};
}
