import { cookies } from "next/headers";
import { listBranches } from "@erp/core/tenants";

const ACTIVE_BRANCH_COOKIE = "active-branch-id";

/**
 * The branch the current user is "working as" in the top nav's branch
 * switcher — like AsipBook's header selector, this scopes what a page shows
 * without changing which branch a given document (invoice, order, etc.) is
 * posted to, which stays its own explicit field. Falls back to head office
 * (or the first branch) when nothing is selected yet, or the cookie points
 * at a branch that no longer exists / belongs to another tenant.
 */
export async function getActiveBranch(tenantId: string) {
  const branches = await listBranches(tenantId);
  if (branches.length === 0) return null;

  const cookieStore = await cookies();
  const selectedId = cookieStore.get(ACTIVE_BRANCH_COOKIE)?.value;
  const selected = selectedId ? branches.find((b) => b.id === selectedId) : undefined;
  return selected ?? branches.find((b) => b.isHeadOffice) ?? branches[0]!;
}

/** Branch id to filter a document list/report by — undefined at Head Office (treated as "show every branch"), the branch's own id otherwise. */
export async function getActiveBranchFilter(tenantId: string): Promise<string | undefined> {
  const activeBranch = await getActiveBranch(tenantId);
  return activeBranch?.isHeadOffice ? undefined : activeBranch?.id;
}

export async function setActiveBranchCookie(branchId: string) {
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_BRANCH_COOKIE, branchId, { path: "/", maxAge: 60 * 60 * 24 * 365 });
}
