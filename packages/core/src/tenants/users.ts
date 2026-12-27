import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { loginEvents, userRoles, users } from "@erp/db/schema";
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

export const updateOwnProfileInput = z.object({
  name: z.string().min(1).max(200),
  phone: z.string().max(32).optional(),
  addressStreet: z.string().max(200).optional(),
  addressCity: z.string().max(100).optional(),
  addressDistrict: z.string().max(100).optional(),
  addressProvince: z.string().max(100).optional(),
  addressCountry: z.string().max(100).optional(),
});
export type UpdateOwnProfileInput = z.infer<typeof updateOwnProfileInput>;

export async function updateOwnProfile(tenantId: string, userId: string, input: UpdateOwnProfileInput) {
  const [row] = await db
    .update(users)
    .set({
      name: input.name,
      phone: input.phone ?? null,
      addressStreet: input.addressStreet ?? null,
      addressCity: input.addressCity ?? null,
      addressDistrict: input.addressDistrict ?? null,
      addressProvince: input.addressProvince ?? null,
      addressCountry: input.addressCountry ?? null,
      updatedAt: new Date(),
    })
    .where(and(eq(users.id, userId), eq(users.tenantId, tenantId)))
    .returning();
  if (!row) throw new Error("User not found");
  return row;
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB — stored inline as a data URI, so kept small
const AVATAR_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export class InvalidAvatarError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidAvatarError";
  }
}

/** Replaces the user's avatar with the given image bytes, stored inline as a data URI (no external image host configured). Pass null to remove it. */
export async function updateUserAvatar(
  tenantId: string,
  userId: string,
  file: { mimeType: string; buffer: Buffer } | null,
) {
  let image: string | null = null;
  if (file) {
    if (!AVATAR_MIME_TYPES.has(file.mimeType)) throw new InvalidAvatarError("Avatar must be a JPG, PNG, WEBP or GIF image.");
    if (file.buffer.byteLength > MAX_AVATAR_BYTES) throw new InvalidAvatarError("Avatar must be 2MB or smaller.");
    image = `data:${file.mimeType};base64,${file.buffer.toString("base64")}`;
  }

  const [row] = await db
    .update(users)
    .set({ image, updatedAt: new Date() })
    .where(and(eq(users.id, userId), eq(users.tenantId, tenantId)))
    .returning();
  if (!row) throw new Error("User not found");
  return row;
}

/** Records a successful sign-in — called from the NextAuth credentials/impersonation authorize paths. */
export async function recordLoginEvent(tenantId: string, userId: string, method: "credentials" | "impersonation") {
  await db.insert(loginEvents).values({ tenantId, userId, method });
}

/** Most recent sign-ins for a user's own "Recent sign-in activity" view — newest first. */
export async function listRecentLoginEvents(tenantId: string, userId: string, limit = 10) {
  return db.query.loginEvents.findMany({
    where: and(eq(loginEvents.tenantId, tenantId), eq(loginEvents.userId, userId)),
    orderBy: (le, { desc }) => [desc(le.createdAt)],
    limit,
  });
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
