"use server";

import { revalidatePath } from "next/cache";
import { updateOwnProfile, updateOwnProfileInput, updateUserAvatar, InvalidAvatarError } from "@erp/core/tenants";
import { requireSession } from "@/lib/session";

export async function updateProfileAction(
  _prevState: { error?: string; success?: boolean } | undefined,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const { tenantId, userId } = await requireSession();

  const parsed = updateOwnProfileInput.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone") || undefined,
    addressStreet: formData.get("addressStreet") || undefined,
    addressCity: formData.get("addressCity") || undefined,
    addressDistrict: formData.get("addressDistrict") || undefined,
    addressProvince: formData.get("addressProvince") || undefined,
    addressCountry: formData.get("addressCountry") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  await updateOwnProfile(tenantId, userId, parsed.data);
  revalidatePath("/profile");
  return { success: true };
}

export async function uploadAvatarAction(formData: FormData): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image to upload." };

  const buffer = Buffer.from(await file.arrayBuffer());
  try {
    await updateUserAvatar(tenantId, userId, { mimeType: file.type, buffer });
  } catch (err) {
    if (err instanceof InvalidAvatarError) return { error: err.message };
    throw err;
  }

  revalidatePath("/profile");
  return {};
}

export async function removeAvatarAction(): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await updateUserAvatar(tenantId, userId, null);
  revalidatePath("/profile");
  return {};
}
