"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@erp/ui/button";
import { updateBillingAction } from "./actions";

export interface BillingEditorProps {
  tenantId: string;
  tenantName: string;
  plan: string | null;
  status: string | null;
  billingCycle: string | null;
  amount: string | null;
  currency: string | null;
  currentPeriodEnd: string | null; // ISO date or null
  /** Pass to drive the dialog from an external trigger (e.g. a RowMenu item) instead of the built-in "Billing" button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Formats using the date's local fields — toISOString() converts to UTC first, which shifts the date back a day in timezones ahead of UTC (e.g. Sri Lanka, UTC+5:30). */
function formatDateInput(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, days: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function addYears(base: Date, years: number) {
  const d = new Date(base);
  d.setFullYear(d.getFullYear() + years);
  return d;
}

function parseDateInput(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

const MONTHLY_CYCLE_DAYS = 30;
const LIFETIME_MAINTENANCE_CYCLE_YEARS = 1;

/**
 * The subscription is valid through this date once the given date's payment
 * is recorded — a fixed cycle, not a calendar month, so it's always exactly
 * 30 days (or 1 year for lifetime maintenance). Renewing early (before
 * `currentPeriodEnd`) extends from the existing due date rather than from
 * today, so the tenant doesn't lose the time they already paid for.
 */
function computeValidThrough(paymentDate: string, cycle: string, currentPeriodEnd: string | null): Date {
  const paid = parseDateInput(paymentDate);
  const existing = currentPeriodEnd ? new Date(currentPeriodEnd) : null;
  const base = existing && existing > paid ? existing : paid;
  return cycle === "lifetime" ? addYears(base, LIFETIME_MAINTENANCE_CYCLE_YEARS) : addDays(base, MONTHLY_CYCLE_DAYS);
}

/** Opens a small modal to record a manually-collected payment — see updateBilling() for why this isn't a live payment gateway yet. */
export function BillingEditor(props: BillingEditorProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = props.open !== undefined;
  const open = controlled ? props.open! : internalOpen;
  const setOpen = controlled ? props.onOpenChange! : setInternalOpen;
  const [cycle, setCycle] = useState(props.billingCycle ?? "monthly");
  const [paymentDate, setPaymentDate] = useState(formatDateInput(new Date()));
  const validThrough = paymentDate ? computeValidThrough(paymentDate, cycle, cycle === props.billingCycle ? props.currentPeriodEnd : null) : null;
  const [state, formAction, pending] = useActionState(updateBillingAction, undefined);
  const wasPending = useRef(false);

  // Close only on the pending -> done transition for a submit made while
  // open, not on every render where `state` still holds a prior success
  // (useActionState never resets it) — otherwise reopening the modal later
  // would see that stale success and auto-close it right away.
  useEffect(() => {
    if (pending) {
      wasPending.current = true;
      return;
    }
    if (!wasPending.current) return;
    wasPending.current = false;

    if (open && !state?.error) {
      setOpen(false);
    }
  }, [pending, state, open]);

  // Controlled usage (opened via an external trigger, e.g. a RowMenu item)
  // has no onClick to reset these on open — do it here instead.
  const prevOpen = useRef(open);
  useEffect(() => {
    if (controlled && open && !prevOpen.current) {
      setCycle(props.billingCycle ?? "monthly");
      setPaymentDate(formatDateInput(new Date()));
    }
    prevOpen.current = open;
  }, [open, controlled, props.billingCycle]);

  function openReset() {
    setCycle(props.billingCycle ?? "monthly");
    setPaymentDate(formatDateInput(new Date()));
    setOpen(true);
  }

  return (
    <>
      {!controlled && (
        <button
          type="button"
          onClick={openReset}
          className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-400"
        >
          Billing
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center whitespace-normal bg-slate-900/40 p-4 print:hidden"
          onClick={() => !pending && setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold text-slate-900">Record payment — {props.tenantName}</h2>
            <p className="mt-1 text-xs text-slate-500">
              There's no live payment gateway wired up — record what the tenant actually paid you outside the
              app.
            </p>
            {props.currentPeriodEnd && (
              <p className="mt-1 text-xs text-slate-400">
                Currently valid through {new Date(props.currentPeriodEnd).toLocaleDateString()}.
              </p>
            )}

            <form action={formAction} className="mt-4 flex flex-col gap-3">
              <input type="hidden" name="tenantId" value={props.tenantId} />

              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Plan</span>
                <select
                  name="plan"
                  defaultValue={props.plan ?? "pos"}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                >
                  <option value="pos">POS</option>
                  <option value="business">Business</option>
                  <option value="erp">ERP</option>
                </select>
              </label>

              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Status</span>
                <select
                  name="status"
                  defaultValue={props.status ?? "trialing"}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                >
                  <option value="trialing">Trialing</option>
                  <option value="active">Active</option>
                  <option value="past_due">Past due</option>
                  <option value="canceled">Canceled</option>
                </select>
              </label>

              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Billing cycle</span>
                <select
                  name="billingCycle"
                  value={cycle}
                  onChange={(e) => setCycle(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                >
                  <option value="monthly">Monthly (renews every period)</option>
                  <option value="lifetime">Lifetime (one-time purchase)</option>
                </select>
              </label>

              <p className="rounded-md bg-slate-50 px-2.5 py-2 text-xs text-slate-500 dark:bg-slate-700/50">
                {cycle === "lifetime"
                  ? "Lifetime plans never expire. Support is free for the first year, then a maintenance fee is billed yearly — recording a payment below covers the next 12 months. Missing it locks the tenant out of the app after a 30-day grace period, until it's recorded as paid."
                  : "The tenant is locked out of the app automatically once the period below ends, until a renewal payment is recorded — every plan is paid, so there's no free tier to fall back to."}
              </p>

              <div className="flex gap-2">
                <label className="flex-1 text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Amount paid</span>
                  <input
                    name="amount"
                    defaultValue={props.amount ?? ""}
                    placeholder="4500.00"
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </label>
                <label className="w-24 text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Currency</span>
                  <input
                    name="currency"
                    defaultValue={props.currency ?? "LKR"}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </label>
              </div>

              <label className="text-sm">
                <span className="mb-1 block font-medium text-slate-700">Payment date</span>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </label>

              <input type="hidden" name="currentPeriodEnd" value={validThrough ? formatDateInput(validThrough) : ""} />

              <p className="rounded-md bg-slate-50 px-2.5 py-2 text-xs text-slate-600 dark:bg-slate-700/50 dark:text-slate-300">
                {validThrough ? (
                  <>
                    {cycle === "lifetime" ? "Maintenance covered through " : "Subscription valid through "}
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {validThrough.toLocaleDateString()}
                    </span>{" "}
                    —{" "}
                    {cycle === props.billingCycle && props.currentPeriodEnd && new Date(props.currentPeriodEnd) > parseDateInput(paymentDate)
                      ? `${cycle === "lifetime" ? "1 year" : `${MONTHLY_CYCLE_DAYS} days`} from the current due date (paying early doesn't lose the remaining time)`
                      : `${cycle === "lifetime" ? "1 year" : `${MONTHLY_CYCLE_DAYS} days`} from the payment date above`}
                    .
                  </>
                ) : (
                  "Pick a payment date to see the covered period."
                )}
              </p>

              {state?.error && <p className="text-sm text-danger-600">{state.error}</p>}

              <div className="mt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
                  Cancel
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending ? "Saving..." : "Save"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
