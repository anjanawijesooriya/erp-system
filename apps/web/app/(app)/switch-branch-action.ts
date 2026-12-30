"use server";

import { revalidatePath } from "next/cache";
import { getUserAccessibleBranchIds } from "@erp/core/rbac";
import { setActiveBranchCookie } from "@/lib/active-branch";
import { requireSession } from "@/lib/session";

/** Switches the header's "working as" branch — see lib/active-branch.ts. */
export async function switchActiveBranchAction(branchId: string): Promise<{ error?: string }> {
  const { userId, impersonatedByAdminId } = await requireSession();
  if (!impersonatedByAdminId) {
    const accessibleBranchIds = await getUserAccessibleBranchIds(userId);
    if (accessibleBranchIds && !accessibleBranchIds.includes(branchId)) {
      return { error: "You don't have access to that branch." };
    }
  }
  await setActiveBranchCookie(branchId);
  revalidatePath("/", "layout");
  return {};
}
