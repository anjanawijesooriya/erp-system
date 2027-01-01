import { listTenantUsers } from "../tenants";

/**
 * Who a platform admin's "View as tenant" lands as — prefers an active user
 * with the Owner role (full access, so nothing looks artificially locked
 * down), falling back to the first active user if there's no Owner. Returns
 * null when the tenant has no active user at all (shouldn't normally
 * happen, but a deactivated-everyone tenant has nothing to impersonate as).
 */
export async function pickImpersonationTarget(tenantId: string) {
  const users = await listTenantUsers(tenantId);
  const active = users.filter((u) => u.isActive);
  if (active.length === 0) return null;

  const owner = active.find((u) => u.roles.some((r) => r.role?.name === "Owner"));
  return owner ?? active[0];
}
