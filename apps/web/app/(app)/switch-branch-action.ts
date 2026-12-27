"use server";

import { revalidatePath } from "next/cache";
import { setActiveBranchCookie } from "@/lib/active-branch";
import { requireSession } from "@/lib/session";

/** Switches the header's "working as" branch — see lib/active-branch.ts. */
export async function switchActiveBranchAction(branchId: string): Promise<{ error?: string }> {
  await requireSession();
  await setActiveBranchCookie(branchId);
  revalidatePath("/", "layout");
  return {};
}
