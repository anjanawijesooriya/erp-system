"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { RowMenu } from "@erp/ui/row-menu";
import { BillingEditor, type BillingEditorProps } from "./billing-editor";
import {
  deleteTenantAction,
  extendTrialAction,
  lockTenantAction,
  setTenantMaintenanceAction,
  unlockTenantAction,
  viewTenantAction,
} from "./actions";

export interface TenantActionsProps {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  isActive: boolean;
  lockedReason: string | null;
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  maintenanceUntil: string | null;
  isTrialing: boolean;
  billing: Omit<BillingEditorProps, "tenantId" | "tenantName" | "open" | "onOpenChange">;
}

/** Formats a Date for a datetime-local input using local fields, same reasoning as billing-editor's formatDateInput. */
function formatDateTimeInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TenantActions(props: TenantActionsProps) {
  const [lockOpen, setLockOpen] = useState(false);
  const [lockReason, setLockReason] = useState("");
  const [lockState, lockAction, lockPending] = useActionState(lockTenantAction, undefined);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmSlug, setConfirmSlug] = useState("");
  const [deleteState, deleteFormAction, deletePending] = useActionState(deleteTenantAction, undefined);

  const [maintOpen, setMaintOpen] = useState(false);
  const [maintMessage, setMaintMessage] = useState(props.maintenanceMessage ?? "");
  const [maintUntil, setMaintUntil] = useState(props.maintenanceUntil ? formatDateTimeInput(new Date(props.maintenanceUntil)) : "");
  const [maintState, maintFormAction, maintPending] = useActionState(setTenantMaintenanceAction, undefined);

  const [extending, setExtending] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [billingOpen, setBillingOpen] = useState(false);
  const [, startViewTransition] = useTransition();

  const lockWasPending = useRef(false);
  useEffect(() => {
    if (lockPending) {
      lockWasPending.current = true;
      return;
    }
    if (!lockWasPending.current) return;
    lockWasPending.current = false;
    if (lockOpen && !lockState?.error) setLockOpen(false);
  }, [lockPending, lockState, lockOpen]);

  const maintWasPending = useRef(false);
  useEffect(() => {
    if (maintPending) {
      maintWasPending.current = true;
      return;
    }
    if (!maintWasPending.current) return;
    maintWasPending.current = false;
    if (maintOpen && !maintState?.error) setMaintOpen(false);
  }, [maintPending, maintState, maintOpen]);

  const items = [
    { label: "Billing", onClick: () => setBillingOpen(true) },
    { label: "Log view (audit)", onClick: () => startViewTransition(() => viewTenantAction(props.tenantId)) },
    props.isActive
      ? { label: "Lock tenant", tone: "danger" as const, onClick: () => setLockOpen(true) }
      : {
          label: unlocking ? "Unlocking…" : "Unlock tenant",
          disabled: unlocking,
          onClick: async () => {
            setUnlocking(true);
            await unlockTenantAction(props.tenantId);
            setUnlocking(false);
          },
        },
    ...(props.isTrialing
      ? [
          {
            label: extending ? "Extending…" : "Extend trial +7d",
            disabled: extending,
            onClick: async () => {
              setExtending(true);
              await extendTrialAction(props.tenantId);
              setExtending(false);
            },
          },
        ]
      : []),
    {
      label: props.maintenanceMode ? "Editing maintenance" : "Maintenance",
      onClick: () => {
        setMaintMessage(props.maintenanceMessage ?? "");
        setMaintUntil(props.maintenanceUntil ? formatDateTimeInput(new Date(props.maintenanceUntil)) : "");
        setMaintOpen(true);
      },
    },
    { label: "Delete tenant", tone: "danger" as const, onClick: () => setDeleteOpen(true) },
  ];

  return (
    <>
      <RowMenu items={items} />

      <BillingEditor
        tenantId={props.tenantId}
        tenantName={props.tenantName}
        open={billingOpen}
        onOpenChange={setBillingOpen}
        {...props.billing}
      />

      {/* Lock dialog */}
      {lockOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40 p-4 print:hidden"
          onClick={() => !lockPending && setLockOpen(false)}
        >
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-base font-semibold text-slate-900">Lock {props.tenantName}</h2>
            <p className="mt-1 text-xs text-slate-500">
              Every user of this tenant is signed out of the app immediately and sees a lock screen until you unlock
              it — independent of their subscription status.
            </p>
            <form action={lockAction} className="mt-4 flex flex-col gap-3">
              <input type="hidden" name="tenantId" value={props.tenantId} />
              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Reason (shown to the tenant, optional)</span>
                <textarea
                  name="reason"
                  value={lockReason}
                  onChange={(e) => setLockReason(e.target.value)}
                  rows={2}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  placeholder="e.g. Payment dispute under review"
                />
              </label>
              {lockState?.error && <p className="text-sm text-danger-600">{lockState.error}</p>}
              <div className="mt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setLockOpen(false)} disabled={lockPending}>
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" disabled={lockPending}>
                  {lockPending ? "Locking…" : "Lock tenant"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Maintenance dialog */}
      {maintOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40 p-4 print:hidden"
          onClick={() => !maintPending && setMaintOpen(false)}
        >
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-base font-semibold text-slate-900">Maintenance — {props.tenantName}</h2>
            <p className="mt-1 text-xs text-slate-500">
              While on, every user of this tenant sees a maintenance screen instead of the app. Use this to work on
              just this shop's data without affecting anyone else.
            </p>
            <form action={maintFormAction} className="mt-4 flex flex-col gap-3">
              <input type="hidden" name="tenantId" value={props.tenantId} />
              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Message shown to the tenant</span>
                <textarea
                  name="message"
                  value={maintMessage}
                  onChange={(e) => setMaintMessage(e.target.value)}
                  rows={2}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  placeholder="e.g. Migrating your data to a new server, back shortly."
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Expected back by (optional ETA)</span>
                <input
                  type="datetime-local"
                  name="until"
                  value={maintUntil}
                  onChange={(e) => setMaintUntil(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </label>
              {maintState?.error && <p className="text-sm text-danger-600">{maintState.error}</p>}
              <div className="mt-2 flex justify-between gap-2">
                {props.maintenanceMode && (
                  <Button
                    type="submit"
                    name="enabled"
                    value="off"
                    variant="outline"
                    disabled={maintPending}
                    formNoValidate
                  >
                    Turn off
                  </Button>
                )}
                <div className="ml-auto flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setMaintOpen(false)} disabled={maintPending}>
                    Cancel
                  </Button>
                  <Button type="submit" name="enabled" value="on" disabled={maintPending}>
                    {maintPending ? "Saving…" : props.maintenanceMode ? "Update" : "Turn on"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete dialog — type-to-confirm since this is irreversible */}
      {deleteOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40 p-4 print:hidden"
          onClick={() => !deletePending && setDeleteOpen(false)}
        >
          <div role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-base font-semibold text-danger-700">Delete {props.tenantName}?</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              This permanently deletes this tenant and every record it owns — invoices, products, stock history,
              everything. There is no recycle bin for this and it cannot be undone.
            </p>
            <form action={deleteFormAction} className="mt-4 flex flex-col gap-3">
              <input type="hidden" name="tenantId" value={props.tenantId} />
              <input type="hidden" name="tenantName" value={props.tenantName} />
              <input type="hidden" name="tenantSlug" value={props.tenantSlug} />
              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">
                  Type <span className="font-mono">{props.tenantSlug}</span> to confirm
                </span>
                <input
                  name="confirmSlug"
                  value={confirmSlug}
                  onChange={(e) => setConfirmSlug(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  autoComplete="off"
                />
              </label>
              {deleteState?.error && <p className="text-sm text-danger-600">{deleteState.error}</p>}
              <div className="mt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)} disabled={deletePending}>
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" disabled={deletePending || confirmSlug !== props.tenantSlug}>
                  {deletePending ? "Deleting…" : "Delete permanently"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
