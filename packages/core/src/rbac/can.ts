import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "@erp/db";
import { permissions, rolePermissions, userRoles } from "@erp/db/schema";
import type { PermissionKey } from "./permissions";

/**
 * Returns true if the user holds a role (scoped to the given branch, or
 * tenant-wide) that grants `permission`. Always check this server-side —
 * never trust a client-sent role/permission claim.
 */
export async function can(
  userId: string,
  permission: PermissionKey,
  opts?: { branchId?: string },
): Promise<boolean> {
  const rows = await db
    .select({ key: permissions.key })
    .from(userRoles)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, userRoles.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(
      and(
        eq(userRoles.userId, userId),
        eq(permissions.key, permission),
        opts?.branchId
          ? or(isNull(userRoles.branchId), eq(userRoles.branchId, opts.branchId))
          : undefined,
      ),
    )
    .limit(1);

  return rows.length > 0;
}

/**
 * The branch(es) a user is allowed to see/act on, independent of any single
 * permission: the union of every `userRoles` row's `branchId`. `null` means
 * unrestricted (the user holds at least one role assignment with
 * `branchId = null`, i.e. tenant-wide) — callers should treat that as "don't
 * filter". Otherwise returns the specific branch IDs to filter by.
 */
export async function getUserAccessibleBranchIds(userId: string): Promise<string[] | null> {
  const rows = await db
    .select({ branchId: userRoles.branchId })
    .from(userRoles)
    .where(eq(userRoles.userId, userId));

  if (rows.some((r) => r.branchId === null)) return null;

  return [...new Set(rows.map((r) => r.branchId as string))];
}

/**
 * Like assertCan, but also requires the permission come from an
 * unrestricted (tenant-wide) role assignment. For resources with no
 * branchId of their own — suppliers, products — a user limited to one
 * branch shouldn't be able to create/edit/delete master data every other
 * branch depends on too, even though `can()` alone would grant it (it
 * only checks branch scope when a branchId is passed in).
 */
export async function assertCanTenantWide(userId: string, permission: PermissionKey): Promise<void> {
  await assertCan(userId, permission);
  if ((await getUserAccessibleBranchIds(userId)) !== null) {
    throw new ForbiddenError(permission);
  }
}

export class ForbiddenError extends Error {
  constructor(permission: string) {
    super(`Missing permission: ${permission}`);
    this.name = "ForbiddenError";
  }
}

/** Throws ForbiddenError if the user lacks the permission. Use in server actions/route handlers. */
export async function assertCan(
  userId: string,
  permission: PermissionKey,
  opts?: { branchId?: string },
): Promise<void> {
  if (!(await can(userId, permission, opts))) {
    throw new ForbiddenError(permission);
  }
}
