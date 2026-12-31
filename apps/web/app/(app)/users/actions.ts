"use server";

import { revalidatePath } from "next/cache";
import {
  inviteUser,
  inviteUserInput,
  deactivateUser,
  reactivateUser,
  deleteUser,
  addUserRole,
  addUserRoleInput,
  removeUserRole,
} from "@erp/core/tenants";
import { assertCanTenantWide, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function inviteUserAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.USER_MANAGE);

  const parsed = inviteUserInput.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    roleId: formData.get("roleId"),
    branchId: formData.get("branchId") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await inviteUser(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to invite user" };
  }

  revalidatePath("/users");
  return {};
}

export async function deactivateUserAction(targetUserId: string) {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.USER_MANAGE);
  await deactivateUser(tenantId, targetUserId);
  revalidatePath("/users");
}

export async function reactivateUserAction(targetUserId: string) {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.USER_MANAGE);
  await reactivateUser(tenantId, targetUserId);
  revalidatePath("/users");
}

export async function addUserRoleAction(
  targetUserId: string,
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.USER_MANAGE);

  const parsed = addUserRoleInput.safeParse({
    roleId: formData.get("roleId"),
    branchId: formData.get("branchId") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await addUserRole(tenantId, targetUserId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to add role" };
  }

  revalidatePath("/users");
  return {};
}

export async function removeUserRoleAction(targetUserId: string, userRoleId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.USER_MANAGE);

  try {
    await removeUserRole(tenantId, targetUserId, userRoleId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to remove role" };
  }

  revalidatePath("/users");
  return {};
}

export async function deleteUserAction(targetUserId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.USER_MANAGE);

  if (targetUserId === userId) {
    return { error: "You can't delete your own account." };
  }

  try {
    await deleteUser(tenantId, targetUserId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete user" };
  }

  revalidatePath("/users");
  return {};
}
