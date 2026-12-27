import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { userRoles, users } from "@erp/db/schema";
import { assertWithinLimit } from "../plans/feature-gate";

export const inviteUserInput = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  roleId: z.string().uuid(),
  branchId: z.string().uuid().optional(), // omitted = role applies tenant-wide
});
export type InviteUserInput = z.infer<typeof inviteUserInput>;

export async function listTenantUsers(tenantId: string) {
  return db.query.users.findMany({
    where: eq(users.tenantId, tenantId),
    orderBy: (u, { asc }) => [asc(u.name)],
    with: { roles: { with: { role: true, branch: true } } },
  });
}

/** Enforces the plan's maxUsers limit — see packages/core/src/plans/feature-gate.ts. */
export async function inviteUser(tenantId: string, input: InviteUserInput) {
  await assertWithinLimit(tenantId, "maxUsers");

  const passwordHash = await bcrypt.hash(input.password, 10);

  return db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ tenantId, name: input.name, email: input.email, passwordHash })
      .returning();
    if (!user) throw new Error("Failed to create user");

    await tx.insert(userRoles).values({ userId: user.id, roleId: input.roleId, branchId: input.branchId });

    return user;
  });
}

export const addUserRoleInput = z.object({
  roleId: z.string().uuid(),
  branchId: z.string().uuid().optional(), // omitted = role applies tenant-wide
});
export type AddUserRoleInput = z.infer<typeof addUserRoleInput>;

export class DuplicateRoleAssignmentError extends Error {
  constructor() {
    super("This user already holds that role at that branch (or tenant-wide).");
    this.name = "DuplicateRoleAssignmentError";
  }
}

/** Adds one more (role, branch) assignment to a user, on top of whatever they already hold — the same person can be e.g. Cashier @ Puttalam and Technician @ Kurunegala at once. */
export async function addUserRole(tenantId: string, userId: string, input: AddUserRoleInput) {
  const user = await db.query.users.findFirst({ where: and(eq(users.id, userId), eq(users.tenantId, tenantId)) });
  if (!user) throw new Error("User not found");

  try {
    const [row] = await db
      .insert(userRoles)
      .values({ userId, roleId: input.roleId, branchId: input.branchId })
      .returning();
    return row;
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "23505") {
      throw new DuplicateRoleAssignmentError();
    }
    throw err;
  }
}

/** Removes a single (role, branch) assignment. A user must keep at least one role, so this refuses to remove their last one. */
export async function removeUserRole(tenantId: string, userId: string, userRoleId: string) {
  const assignments = await db.query.userRoles.findMany({
    where: eq(userRoles.userId, userId),
  });
  const user = await db.query.users.findFirst({ where: and(eq(users.id, userId), eq(users.tenantId, tenantId)) });
  if (!user) throw new Error("User not found");
  if (assignments.length <= 1) throw new Error("A user must have at least one role — add another before removing this one.");

  const [row] = await db
    .delete(userRoles)
    .where(and(eq(userRoles.id, userRoleId), eq(userRoles.userId, userId)))
    .returning();
  if (!row) throw new Error("Role assignment not found");
  return row;
}

export async function deactivateUser(tenantId: string, userId: string) {
  const [row] = await db
    .update(users)
    .set({ isActive: false })
    .where(and(eq(users.id, userId), eq(users.tenantId, tenantId)))
    .returning();
  return row;
}

export async function reactivateUser(tenantId: string, userId: string) {
  const [row] = await db
    .update(users)
    .set({ isActive: true })
    .where(and(eq(users.id, userId), eq(users.tenantId, tenantId)))
    .returning();
  return row;
}

export async function updateOwnProfile(tenantId: string, userId: string, input: { name: string }) {
  const [row] = await db
    .update(users)
    .set({ name: input.name, updatedAt: new Date() })
    .where(and(eq(users.id, userId), eq(users.tenantId, tenantId)))
    .returning();
  if (!row) throw new Error("User not found");
  return row;
}

export class IncorrectPasswordError extends Error {
  constructor() {
    super("Current password is incorrect.");
    this.name = "IncorrectPasswordError";
  }
}

/** Lets a signed-in user change their own password, after verifying the current one. */
export async function changeOwnPassword(tenantId: string, userId: string, currentPassword: string, newPassword: string) {
  const user = await db.query.users.findFirst({ where: and(eq(users.id, userId), eq(users.tenantId, tenantId)) });
  if (!user || !user.passwordHash) throw new IncorrectPasswordError();

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) throw new IncorrectPasswordError();

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
}

export class UserHasActivityError extends Error {
  constructor() {
    super(
      "This staff member has posted transactions (sales, journals, etc.) and can't be deleted — deleting them would break those records' history. Deactivate them instead to revoke sign-in access while keeping the audit trail intact.",
    );
    this.name = "UserHasActivityError";
  }
}

/**
 * Permanently removes the user row. Most tenants should deactivate instead
 * (see deactivateUser) — this only succeeds for a user who has never
 * created a business record, since every such table references
 * created_by_user_id with ON DELETE RESTRICT precisely so "who did this"
 * never silently goes missing. Postgres enforces that for us; we just
 * translate the 23503 (foreign_key_violation) it raises into a readable
 * error instead of listing every referencing table here ourselves.
 */
export async function deleteUser(tenantId: string, userId: string) {
  try {
    const [row] = await db
      .delete(users)
      .where(and(eq(users.id, userId), eq(users.tenantId, tenantId)))
      .returning();
    return row;
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "23503") {
      throw new UserHasActivityError();
    }
    throw err;
  }
}
