"use client";

import { useState, useTransition } from "react";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { ConfirmDialog } from "@erp/ui/dialog";
import { useToast } from "@erp/ui/toast";
import { PackageIcon } from "@/components/icons";
import { RECYCLE_BIN_ENTITY_LABELS } from "@erp/core/recycle-bin/constants";
import { restoreRecordAction, deleteRecordAction, emptyRecycleBinAction, setRecycleBinEnabledAction } from "./actions";

interface Item {
  entityType: "customer" | "supplier" | "product";
  id: string;
  name: string;
  deletedAt: string;
  deletedByName: string | null;
  expiresAt: string;
}

export function RecycleBinClient({ items, recycleBinEnabled }: { items: Item[]; recycleBinEnabled: boolean }) {
  const [pending, startTransition] = useTransition();
  const [enabled, setEnabled] = useState(recycleBinEnabled);
  const [confirmingEmpty, setConfirmingEmpty] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState<Item | null>(null);
  const toast = useToast();

  function restore(entityType: string, id: string) {
    startTransition(async () => {
      const result = await restoreRecordAction(entityType, id);
      toast(result.error ?? "Restored.", result.error ? "error" : "success");
    });
  }

  function deleteOne() {
    if (!confirmingDelete) return;
    const item = confirmingDelete;
    startTransition(async () => {
      const result = await deleteRecordAction(item.entityType, item.id);
      setConfirmingDelete(null);
      toast(result.error ?? "Permanently deleted.", result.error ? "error" : "success");
    });
  }

  function emptyBin() {
    startTransition(async () => {
      const result = await emptyRecycleBinAction();
      setConfirmingEmpty(false);
      if (result.error) {
        toast(result.error, "error");
        return;
      }
      toast(
        result.keptCount
          ? `Permanently deleted ${result.deletedCount}. ${result.keptCount} couldn't be deleted — still referenced elsewhere.`
          : `Permanently deleted ${result.deletedCount}.`,
        "success",
      );
    });
  }

  function toggleEnabled(next: boolean) {
    setEnabled(next);
    startTransition(async () => {
      const result = await setRecycleBinEnabledAction(next);
      if (result.error) {
        toast(result.error, "error");
        setEnabled(!next);
        return;
      }
      toast(next ? "Recycle bin turned on." : "Recycle bin turned off — deletes will be rejected unless something is first restored or purged.", "success");
    });
  }

  function daysLeft(expiresAt: string) {
    const days = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
    return days <= 0 ? "today" : `${days}d`;
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex items-center justify-between p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Recycle bin enabled</p>
          <p className="text-xs text-slate-500">
            {enabled
              ? "Deleted customers, suppliers, and products land here for 30 days before being auto-purged."
              : "Off — deleting one of these records is rejected until this is turned back on."}
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
          <input type="checkbox" checked={enabled} onChange={(e) => toggleEnabled(e.target.checked)} disabled={pending} className="h-4 w-4" />
          Enable
        </label>
      </Card>

      {items.length === 0 ? (
        <Card>
          <EmptyState icon={<PackageIcon className="h-5 w-5" />} title="The recycle bin is empty." description="Deleted customers, suppliers, and products will show up here." />
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <span className="text-xs text-slate-500">{items.length} item(s)</span>
            <button type="button" onClick={() => setConfirmingEmpty(true)} disabled={pending} className="text-xs font-semibold text-danger-600 hover:underline disabled:opacity-50">
              Empty Recycle Bin
            </button>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Deleted</th>
                <th className="px-4 py-2.5">Deleted by</th>
                <th className="px-4 py-2.5">Expires in</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={`${item.entityType}:${item.id}`} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium text-slate-900">{item.name}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone="slate">{RECYCLE_BIN_ENTITY_LABELS[item.entityType]}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">{new Date(item.deletedAt).toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-slate-500">{item.deletedByName ?? "—"}</td>
                  <td className="px-4 py-2.5 text-slate-500">{daysLeft(item.expiresAt)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => restore(item.entityType, item.id)}
                        className="text-xs font-semibold text-brand-700 hover:underline disabled:opacity-50"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => setConfirmingDelete(item)}
                        className="text-xs font-semibold text-danger-600 hover:underline disabled:opacity-50"
                      >
                        Delete permanently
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
        open={confirmingDelete !== null}
        title={`Permanently delete "${confirmingDelete?.name ?? ""}"?`}
        description="This can't be undone. If it's still referenced elsewhere (invoices, stock, etc.) it can't be deleted."
        confirmLabel="Delete permanently"
        variant="destructive"
        pending={pending}
        onConfirm={deleteOne}
        onCancel={() => setConfirmingDelete(null)}
      />

      <ConfirmDialog
        open={confirmingEmpty}
        title="Permanently delete everything in the recycle bin?"
        description="This can't be undone. Anything still referenced elsewhere (invoices, stock, etc.) will be skipped."
        confirmLabel="Empty Recycle Bin"
        variant="destructive"
        pending={pending}
        onConfirm={emptyBin}
        onCancel={() => setConfirmingEmpty(false)}
      />
    </div>
  );
}
