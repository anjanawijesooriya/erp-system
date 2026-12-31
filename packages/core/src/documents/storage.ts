import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Disk location for uploaded files — process.cwd()/storage/documents/<tenantId>/<documentId>.
 * Works as long as the web app is the process writing/reading (true for both the
 * server action that uploads and the route handler that downloads). Not meant to
 * survive a move to multi-instance hosting without swapping this for real object
 * storage (S3 etc.) — fine for this single-instance deployment.
 */
function storageDir(tenantId: string) {
  return path.join(process.cwd(), "storage", "documents", tenantId);
}

export async function saveFileToDisk(tenantId: string, documentId: string, buffer: Buffer) {
  const dir = storageDir(tenantId);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, documentId), buffer);
}

export async function readFileFromDisk(tenantId: string, documentId: string) {
  return readFile(path.join(storageDir(tenantId), documentId));
}

export async function deleteFileFromDisk(tenantId: string, documentId: string) {
  await unlink(path.join(storageDir(tenantId), documentId)).catch((err) => {
    if (err?.code === "ENOENT") return;
    console.error(`Failed to delete document file ${tenantId}/${documentId} from disk:`, err);
  });
}
