"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Card, EmptyState } from "@erp/ui/card";
import { Button } from "@erp/ui/button";
import { ConfirmDialog } from "@erp/ui/dialog";
import { useToast } from "@erp/ui/toast";
import { FolderIcon, FileIcon, DownloadIcon } from "@/components/icons";
import { createFolderAction, deleteFolderAction, deleteDocumentAction, uploadDocumentAction } from "./actions";

interface Folder {
  id: string;
  name: string;
}
interface Doc {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByName: string | null;
  createdAt: string;
}
interface Stats {
  totalDocuments: number;
  spaceUsedBytes: number;
  totalFolders: number;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentsClient({
  currentFolderId,
  path,
  folders,
  files,
  stats,
}: {
  currentFolderId: string | null;
  path: Folder[];
  folders: Folder[];
  files: Doc[];
  stats: Stats;
}) {
  const [pending, startTransition] = useTransition();
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<{ type: "folder" | "document"; id: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  function createFolder() {
    if (!folderName.trim()) return;
    startTransition(async () => {
      const result = await createFolderAction(folderName, currentFolderId);
      if (result.error) toast(result.error, "error");
      else {
        setFolderName("");
        setShowNewFolder(false);
      }
    });
  }

  function confirmDelete() {
    if (!confirmTarget) return;
    const { type, id } = confirmTarget;
    startTransition(async () => {
      const result = type === "folder" ? await deleteFolderAction(id) : await deleteDocumentAction(id);
      if (result.error) toast(result.error, "error");
      setConfirmTarget(null);
    });
  }

  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.set("file", file);
    if (currentFolderId) formData.set("folderId", currentFolderId);
    startTransition(async () => {
      const result = await uploadDocumentAction(formData);
      toast(result.error ?? `Uploaded ${file.name}.`, result.error ? "error" : "success");
      if (fileInputRef.current) fileInputRef.current.value = "";
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-4">
        <Card className="p-4">
          <p className="text-xs text-slate-500">Total Documents</p>
          <p className="text-2xl font-semibold text-slate-900">{stats.totalDocuments}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Space Used</p>
          <p className="text-2xl font-semibold text-slate-900">{formatBytes(stats.spaceUsedBytes)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Folders</p>
          <p className="text-2xl font-semibold text-slate-900">{stats.totalFolders}</p>
        </Card>
      </div>

      <div className="flex items-center justify-between">
        <nav className="flex items-center gap-1 text-sm text-slate-500">
          <Link href="/documents" className="font-medium text-brand-700 hover:underline">
            Home
          </Link>
          {path.map((p) => (
            <span key={p.id} className="flex items-center gap-1">
              <span>/</span>
              <Link href={`/documents?folder=${p.id}`} className="font-medium text-brand-700 hover:underline">
                {p.name}
              </Link>
            </span>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowNewFolder((v) => !v)} disabled={pending}>
            New Folder
          </Button>
          <Button size="sm" onClick={() => fileInputRef.current?.click()} disabled={pending}>
            Upload
          </Button>
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleUpload} />
        </div>
      </div>

      {showNewFolder && (
        <Card className="flex items-center gap-2 p-4">
          <input
            autoFocus
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && createFolder()}
            placeholder="Folder Name"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <Button size="sm" onClick={createFolder} disabled={pending}>
            Create
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setShowNewFolder(false)}>
            Cancel
          </Button>
        </Card>
      )}

      {folders.length === 0 && files.length === 0 ? (
        <Card>
          <EmptyState icon={<FolderIcon className="h-5 w-5" />} title="This folder is empty." description="Create a folder or upload a file to get started." />
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <table className="w-full text-left text-sm">
            <tbody>
              {folders.map((f) => (
                <tr key={f.id} className="border-t border-slate-100 first:border-t-0">
                  <td className="px-4 py-2.5">
                    <Link href={`/documents?folder=${f.id}`} className="flex items-center gap-2 font-medium text-slate-900 hover:underline">
                      <FolderIcon className="h-4 w-4 text-slate-400" />
                      {f.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5" />
                  <td className="px-4 py-2.5" />
                  <td className="px-4 py-2.5 text-right">
                    <button type="button" disabled={pending} onClick={() => setConfirmTarget({ type: "folder", id: f.id })} className="text-xs font-semibold text-danger-600 hover:underline disabled:opacity-50">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {files.map((f) => (
                <tr key={f.id} className="border-t border-slate-100 first:border-t-0">
                  <td className="px-4 py-2.5">
                    <span className="flex items-center gap-2 font-medium text-slate-900">
                      <FileIcon className="h-4 w-4 text-slate-400" />
                      {f.name}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">{formatBytes(f.sizeBytes)}</td>
                  <td className="px-4 py-2.5 text-slate-500">{f.uploadedByName ?? "—"}</td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <a href={`/api/documents/${f.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
                        <DownloadIcon className="h-3.5 w-3.5" />
                        Download
                      </a>
                      <button type="button" disabled={pending} onClick={() => setConfirmTarget({ type: "document", id: f.id })} className="text-xs font-semibold text-danger-600 hover:underline disabled:opacity-50">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <ConfirmDialog
        open={confirmTarget !== null}
        title={confirmTarget?.type === "folder" ? "Delete this folder and everything in it?" : "Delete this file?"}
        confirmLabel="Delete"
        variant="destructive"
        pending={pending}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
