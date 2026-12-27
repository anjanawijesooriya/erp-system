import { and, eq, isNull } from "drizzle-orm";
import { db } from "@erp/db";
import { documentFolders, documents } from "@erp/db/schema";
import { saveFileToDisk, readFileFromDisk, deleteFileFromDisk } from "./storage";

export async function listFolderContents(tenantId: string, folderId: string | null) {
  const folderCond = folderId ? eq(documentFolders.parentFolderId, folderId) : isNull(documentFolders.parentFolderId);
  const fileCond = folderId ? eq(documents.folderId, folderId) : isNull(documents.folderId);

  const [folders, files] = await Promise.all([
    db.query.documentFolders.findMany({ where: and(eq(documentFolders.tenantId, tenantId), folderCond), orderBy: (f, { asc }) => [asc(f.name)] }),
    db.query.documents.findMany({
      where: and(eq(documents.tenantId, tenantId), fileCond),
      orderBy: (d, { desc }) => [desc(d.createdAt)],
      with: { uploadedBy: true },
    }),
  ]);

  return { folders, files };
}

export async function getFolderPath(tenantId: string, folderId: string | null) {
  const path: { id: string; name: string }[] = [];
  let currentId = folderId;
  while (currentId) {
    const folder = await db.query.documentFolders.findFirst({ where: and(eq(documentFolders.id, currentId), eq(documentFolders.tenantId, tenantId)) });
    if (!folder) break;
    path.unshift({ id: folder.id, name: folder.name });
    currentId = folder.parentFolderId;
  }
  return path;
}

export async function createFolder(tenantId: string, name: string, parentFolderId: string | null) {
  const [folder] = await db.insert(documentFolders).values({ tenantId, name, parentFolderId }).returning();
  return folder!;
}

export async function deleteFolder(tenantId: string, folderId: string) {
  await db.delete(documentFolders).where(and(eq(documentFolders.id, folderId), eq(documentFolders.tenantId, tenantId)));
}

export async function uploadDocument(
  tenantId: string,
  userId: string,
  input: { folderId: string | null; name: string; mimeType: string; buffer: Buffer },
) {
  const [doc] = await db
    .insert(documents)
    .values({
      tenantId,
      folderId: input.folderId,
      name: input.name,
      mimeType: input.mimeType,
      sizeBytes: input.buffer.byteLength,
      uploadedByUserId: userId,
    })
    .returning();
  await saveFileToDisk(tenantId, doc!.id, input.buffer);
  return doc!;
}

export async function getDocumentFile(tenantId: string, documentId: string) {
  const doc = await db.query.documents.findFirst({ where: and(eq(documents.id, documentId), eq(documents.tenantId, tenantId)) });
  if (!doc) return null;
  const buffer = await readFileFromDisk(tenantId, documentId);
  return { doc: doc!, buffer };
}

export async function deleteDocument(tenantId: string, documentId: string) {
  await db.delete(documents).where(and(eq(documents.id, documentId), eq(documents.tenantId, tenantId)));
  await deleteFileFromDisk(tenantId, documentId);
}

export async function getStorageStats(tenantId: string) {
  const [allFiles, allFolders] = await Promise.all([
    db.query.documents.findMany({ where: eq(documents.tenantId, tenantId) }),
    db.query.documentFolders.findMany({ where: eq(documentFolders.tenantId, tenantId) }),
  ]);
  return {
    totalDocuments: allFiles.length,
    spaceUsedBytes: allFiles.reduce((sum, f) => sum + f.sizeBytes, 0),
    totalFolders: allFolders.length,
  };
}
