"use server";

import { z } from "zod";
import { changeOwnPassword, IncorrectPasswordError } from "@erp/core/tenants";
import { requireSession } from "@/lib/session";

const input = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

export async function changePasswordAction(
  _prevState: { error?: string; success?: boolean } | undefined,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const { tenantId, userId } = await requireSession();

  const parsed = input.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  if (formData.get("newPassword") !== formData.get("confirmPassword")) {
    return { error: "New password and confirmation don't match" };
  }

  try {
    await changeOwnPassword(tenantId, userId, parsed.data.currentPassword, parsed.data.newPassword);
    return { success: true };
  } catch (err) {
    if (err instanceof IncorrectPasswordError) return { error: err.message };
    throw err;
  }
}
