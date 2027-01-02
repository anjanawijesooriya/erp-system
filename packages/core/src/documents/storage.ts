import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { put, del, head } from "@vercel/blob";
import { getStore } from "@netlify/blobs";

/**
 * Document file storage. The hosting platform's filesystem is ephemeral and
 * serverless (no shared disk between instances), so in production this uses
 * the current host's blob store: Netlify Blobs when running on Netlify
 * (detected via the NETLIFY env var Netlify sets automatically), or Vercel
 * Blob when BLOB_READ_WRITE_TOKEN is set (kept for a possible future move
 * back to Vercel — see vercel.json.disabled). Without either, falls back to
 * local disk at process.cwd()/storage/documents/<tenantId>/<documentId>,
 * which is fine for single-instance local dev but must not be relied on in
 * any multi-instance or serverless deployment.
 */
function useNetlifyBlobs() {
  return Boolean(process.env.NETLIFY);
}

function useVercelBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function blobPath(tenantId: string, documentId: string) {
  return `documents/${tenantId}/${documentId}`;
}

function documentsStore() {
  return getStore("documents");
}

function storageDir(tenantId: string) {
  return path.join(process.cwd(), "storage", "documents", tenantId);
}

export async function saveFileToDisk(tenantId: string, documentId: string, buffer: Buffer) {
  if (useNetlifyBlobs()) {
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
    await documentsStore().set(blobPath(tenantId, documentId), arrayBuffer);
    return;
  }
  if (useVercelBlob()) {
    await put(blobPath(tenantId, documentId), buffer, { access: "public", addRandomSuffix: false });
    return;
  }
  const dir = storageDir(tenantId);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, documentId), buffer);
}

export async function readFileFromDisk(tenantId: string, documentId: string) {
  if (useNetlifyBlobs()) {
    const data = await documentsStore().get(blobPath(tenantId, documentId), { type: "arrayBuffer" });
    return Buffer.from(data);
  }
  if (useVercelBlob()) {
    const blob = await head(blobPath(tenantId, documentId));
    const response = await fetch(blob.url);
    return Buffer.from(await response.arrayBuffer());
  }
  return readFile(path.join(storageDir(tenantId), documentId));
}

export async function deleteFileFromDisk(tenantId: string, documentId: string) {
  if (useNetlifyBlobs()) {
    await documentsStore()
      .delete(blobPath(tenantId, documentId))
      .catch((err) => {
        console.error(`Failed to delete document blob ${tenantId}/${documentId}:`, err);
      });
    return;
  }
  if (useVercelBlob()) {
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
