"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { updateOwnProfile } from "@erp/core/tenants";
import { requireSession } from "@/lib/session";

const input = z.object({ name: z.string().min(1, "Name is required").max(200) });

export async function updateProfileAction(
  _prevState: { error?: string; success?: boolean } | undefined,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const { tenantId, userId } = await requireSession();

  const parsed = input.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  await updateOwnProfile(tenantId, userId, parsed.data);
  revalidatePath("/profile");
  return { success: true };
}
