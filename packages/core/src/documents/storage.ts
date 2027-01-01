import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { put, del, head } from "@vercel/blob";

/**
 * Document file storage. Vercel's filesystem is ephemeral and serverless
 * (no shared disk between instances), so in production this uses Vercel
 * Blob — set BLOB_READ_WRITE_TOKEN (auto-provided when the Blob store is
 * attached to the Vercel project) to enable it. Without that token, falls
 * back to local disk at process.cwd()/storage/documents/<tenantId>/<documentId>,
 * which is fine for single-instance local dev but must not be relied on in
 * any multi-instance or serverless deployment.
 */
function useBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function blobPath(tenantId: string, documentId: string) {
  return `documents/${tenantId}/${documentId}`;
}

function storageDir(tenantId: string) {
  return path.join(process.cwd(), "storage", "documents", tenantId);
}

export async function saveFileToDisk(tenantId: string, documentId: string, buffer: Buffer) {
  if (useBlob()) {
    await put(blobPath(tenantId, documentId), buffer, { access: "public", addRandomSuffix: false });
    return;
  }
  const dir = storageDir(tenantId);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, documentId), buffer);
}

export async function readFileFromDisk(tenantId: string, documentId: string) {
  if (useBlob()) {
    const blob = await head(blobPath(tenantId, documentId));
    const response = await fetch(blob.url);
    return Buffer.from(await response.arrayBuffer());
  }
  return readFile(path.join(storageDir(tenantId), documentId));
}

export async function deleteFileFromDisk(tenantId: string, documentId: string) {
  if (useBlob()) {
    await del(blobPath(tenantId, documentId)).catch((err) => {
      console.error(`Failed to delete document blob ${tenantId}/${documentId}:`, err);
    });
    return;
  }
  await unlink(path.join(storageDir(tenantId), documentId)).catch((err) => {
    if (err?.code === "ENOENT") return;
    console.error(`Failed to delete document file ${tenantId}/${documentId} from disk:`, err);
  });
}
