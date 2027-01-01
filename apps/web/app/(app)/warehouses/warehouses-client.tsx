"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge, toneForStatus } from "@erp/ui/badge";
import { Button } from "@erp/ui/button";
import { Sheet } from "@erp/ui/sheet";
import { useToast } from "@erp/ui/toast";
import { PlusIcon, BuildingIcon, SwapIcon } from "@/components/icons";
import { WarehouseForm } from "./warehouse-form";
import { BranchForm } from "./branch-form";
import { ShareWarehouseForm } from "./share-warehouse-form";
import { setBranchSyncModeAction, syncBranchNowAction, syncAllBranchesAction, revokeWarehouseAccessAction } from "./actions";

interface BranchSync {
  id: string;
  name: string;
  stockSyncMode: "none" | "sync_with_main" | "sync_all";
  lastSyncedAt: string | null;
}

const SYNC_MODE_LABEL: Record<BranchSync["stockSyncMode"], string> = {
  none: "Independent",
  sync_with_main: "Sync with main",
  sync_all: "Sync all",
};

interface WarehouseStat {
  id: string;
  name: string;
  code: string;
  branchName: string;
  homeBranchId: string;
  isDefault: boolean;
  skuCount: number;
  stockValue: number;
  sharedWithBranches: { branchId: string; branchName: string }[];
}

interface RecentTransfer {
  id: string;
  createdAt: string;
  status: string;
  lineCount: number;
  fromWarehouseName: string;
  toWarehouseName: string;
}

export function WarehousesClient({
  warehouseStats,
  recentTransfers,
  branches,
  allWarehouses,
  branchSync,
  hasHeadOffice,
  canManage,
}: {
  warehouseStats: WarehouseStat[];
  recentTransfers: RecentTransfer[];
  branches: { id: string; name: string }[];
  allWarehouses: { id: string; name: string }[];
  branchSync: BranchSync[];
  hasHeadOffice: boolean;
  canManage: boolean;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [createBranchOpen, setCreateBranchOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const show = useToast();

  function revokeAccess(warehouseId: string, branchId: string) {
    startTransition(async () => {
      const result = await revokeWarehouseAccessAction(warehouseId, branchId);
      if (result.error) show(result.error, "error");
      else show("Branch access removed.", "success");
    });
  }

  function changeSyncMode(branchId: string, mode: BranchSync["stockSyncMode"]) {
    startTransition(async () => {
      try {
        await setBranchSyncModeAction(branchId, mode);
      } catch (err) {
        show(err instanceof Error ? err.message : "Failed to update sync mode", "error");
      }
    });
  }

  function syncNow(branchId: string) {
    setSyncingId(branchId);
    startTransition(async () => {
      const result = await syncBranchNowAction(branchId);
      setSyncingId(null);
      if (result.error) show(result.error, "error");
      else show(`Synced ${result.syncedVariantCount ?? 0} product variant(s) from head office`, "success");
    });
  }

  function syncAll() {
    startTransition(async () => {
      const result = await syncAllBranchesAction();
      if (result.error) show(result.error, "error");
      else show(`Synced ${result.syncedCount ?? 0} branch(es) set to "Sync all"`, "success");
    });
  }

  return (
    <>
      {canManage && (
        <div className="mb-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setCreateBranchOpen(true)} className="gap-1.5">
            <PlusIcon className="h-4 w-4" />
            Add branch
          </Button>
          <Button variant="outline" onClick={() => setShareOpen(true)} className="gap-1.5">
            <SwapIcon className="h-4 w-4" />
            Share warehouse
          </Button>
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
            <PlusIcon className="h-4 w-4" />
            Add warehouse
          </Button>
        </div>
      )}

      {warehouseStats.length === 0 ? (
        <Card>
          <EmptyState icon={<BuildingIcon className="h-5 w-5" />} title="No warehouses yet." description="Add one to start tracking stock." />
        </Card>
      ) : (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {warehouseStats.map((w) => (
            <Card key={w.id} className="flex flex-col gap-3.5 p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-brand-50 text-brand-700">
                    <BuildingIcon className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <div className="text-[15px] font-semibold text-slate-900">{w.name}</div>
                    <div className="text-xs text-slate-400">{w.branchName}</div>
                  </div>
                </div>
                {w.isDefault && <Badge tone="accent">Default</Badge>}
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm text-slate-600">
                <span>SKUs on hand</span>
                <span className="font-semibold text-slate-900">{w.skuCount}</span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>Stock value</span>
                <span className="font-semibold text-slate-900">{w.stockValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
              </div>
              {w.sharedWithBranches.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-400">Also used by:</span>
                  {w.sharedWithBranches.map((b) => (
                    <span
                      key={b.branchId}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                    >
                      {b.branchName}
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => revokeAccess(w.id, b.branchId)}
                          disabled={pending}
                          className="text-slate-400 hover:text-slate-700"
                          aria-label={`Remove ${b.branchName}'s access`}
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
              <Link href="/inventory" className="text-sm font-semibold text-brand-700 hover:text-brand-800">
                View stock →
              </Link>
            </Card>
          ))}
        </div>
      )}

      {hasHeadOffice && branchSync.length > 0 && (
        <Card className="mb-6 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">Branch stock sync</h3>
            {canManage && (
              <Button onClick={syncAll} disabled={pending} className="gap-1.5 bg-slate-800 hover:bg-slate-900">
                <SwapIcon className="h-4 w-4" />
                Sync all branches
              </Button>
            )}
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Branch</th>
                <th className="px-4 py-2.5">Sync mode</th>
                <th className="px-4 py-2.5">Last synced</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {branchSync.map((b) => (
                <tr key={b.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium text-slate-900">{b.name}</td>
                  <td className="px-4 py-2.5">
                    {canManage ? (
                      <select
                        value={b.stockSyncMode}
                        disabled={pending}
                        onChange={(e) => changeSyncMode(b.id, e.target.value as BranchSync["stockSyncMode"])}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                      >
                        {(["none", "sync_with_main", "sync_all"] as const).map((m) => (
                          <option key={m} value={m}>{SYNC_MODE_LABEL[m]}</option>
                        ))}
                      </select>
                    ) : (
                      <Badge tone="slate">{SYNC_MODE_LABEL[b.stockSyncMode]}</Badge>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">{b.lastSyncedAt ? new Date(b.lastSyncedAt).toLocaleString() : "Never"}</td>
                  <td className="px-4 py-2.5 text-right">
                    {canManage && b.stockSyncMode !== "none" && (
                      <button
                        type="button"
                        onClick={() => syncNow(b.id)}
                        disabled={pending}
                        className="text-sm font-semibold text-brand-700 hover:text-brand-800 disabled:opacity-50"
                      >
                        {syncingId === b.id ? "Syncing…" : "Sync now"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">Recent transfers</h3>
        </div>
        {recentTransfers.length === 0 ? (
          <EmptyState icon={<SwapIcon className="h-5 w-5" />} title="No transfers yet." description="Move stock between warehouses from the Transfers page." />
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">From</th>
                <th className="px-4 py-2.5">To</th>
                <th className="px-4 py-2.5">Items</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {recentTransfers.map((t) => (
                <tr key={t.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-medium text-slate-900">{new Date(t.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-2.5 text-slate-600">{t.fromWarehouseName}</td>
                  <td className="px-4 py-2.5 text-slate-600">{t.toWarehouseName}</td>
                  <td className="px-4 py-2.5 text-slate-600">{t.lineCount} line{t.lineCount === 1 ? "" : "s"}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={toneForStatus(t.status)}>{t.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New warehouse"
        description="Add a physical location to hold stock."
        icon={<BuildingIcon className="h-4 w-4" />}
      >
        <WarehouseForm branches={branches} />
      </Sheet>

      <Sheet
        open={createBranchOpen}
        onClose={() => setCreateBranchOpen(false)}
        title="New branch"
        description="Add a physical location your business operates from — it'll show up in the header's branch switcher and in reports."
        icon={<BuildingIcon className="h-4 w-4" />}
      >
        <BranchForm />
      </Sheet>

      <Sheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Share a warehouse"
        description="Give another branch access to an existing warehouse, so they both pull from and sell out of the same live stock — no separate warehouse, no sync job."
        icon={<SwapIcon className="h-4 w-4" />}
      >
        <ShareWarehouseForm warehouses={allWarehouses} branches={branches} onDone={() => setShareOpen(false)} />
      </Sheet>
    </>
  );
}
