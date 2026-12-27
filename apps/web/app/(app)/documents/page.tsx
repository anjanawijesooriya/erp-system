import { listFolderContents, getFolderPath, getStorageStats } from "@erp/core/documents";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { FolderIcon } from "@/components/icons";
import { DocumentsClient } from "./documents-client";

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ folder?: string }> }) {
  const { tenantId, userId } = await requireSession();
  const canManage = await can(userId, PERMISSIONS.DOCUMENT_MANAGE);
  const { folder } = await searchParams;
  const folderId = folder ?? null;

  const [{ folders, files }, path, stats] = canManage
    ? await Promise.all([listFolderContents(tenantId, folderId), getFolderPath(tenantId, folderId), getStorageStats(tenantId)])
    : [{ folders: [], files: [] }, [], { totalDocuments: 0, spaceUsedBytes: 0, totalFolders: 0 }];

  return (
    <main className="mx-auto max-w-5xl p-8">
      <PageHeader title="Documents" description="A shared file manager for this tenant — folders and files, independent of any other module." icon={<FolderIcon className="h-5 w-5" />} />

      {!canManage ? (
        <p className="text-sm text-slate-500">You don&apos;t have permission to view this.</p>
      ) : (
        <DocumentsClient
          currentFolderId={folderId}
          path={path}
          folders={folders.map((f) => ({ id: f.id, name: f.name }))}
          files={files.map((f) => ({
            id: f.id,
            name: f.name,
            mimeType: f.mimeType,
            sizeBytes: f.sizeBytes,
            uploadedByName: f.uploadedBy?.name ?? null,
            createdAt: f.createdAt.toISOString(),
          }))}
          stats={stats}
        />
      )}
    </main>
  );
}
