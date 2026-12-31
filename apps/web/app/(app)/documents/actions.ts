"use server";

import { revalidatePath } from "next/cache";
import { createFolder, deleteFolder, deleteDocument, uploadDocument } from "@erp/core/documents";
import { assertCanTenantWide, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createFolderAction(name: string, parentFolderId: string | null): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.DOCUMENT_MANAGE);
  if (!name.trim()) return { error: "Folder name is required" };

  await createFolder(tenantId, name.trim(), parentFolderId);
  revalidatePath("/documents");
  return {};
}

export async function deleteFolderAction(folderId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.DOCUMENT_MANAGE);

  await deleteFolder(tenantId, folderId);
  revalidatePath("/documents");
  return {};
}

export async function uploadDocumentAction(formData: FormData): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.DOCUMENT_MANAGE);

  const file = formData.get("file");
  const folderId = formData.get("folderId");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to upload" };

  const buffer = Buffer.from(await file.arrayBuffer());
  await uploadDocument(tenantId, userId, {
    folderId: typeof folderId === "string" && folderId ? folderId : null,
    name: file.name,
    mimeType: file.type || "application/octet-stream",
    buffer,
  });
  revalidatePath("/documents");
  return {};
}

export async function deleteDocumentAction(documentId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCanTenantWide(userId, PERMISSIONS.DOCUMENT_MANAGE);

  await deleteDocument(tenantId, documentId);
  revalidatePath("/documents");
  return {};
}
