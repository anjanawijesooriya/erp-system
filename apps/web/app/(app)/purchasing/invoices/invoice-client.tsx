"use client";

import { useMemo, useState, useTransition } from "react";
import { Card, EmptyState } from "@erp/ui/card";
import { Badge, toneForStatus, type BadgeTone } from "@erp/ui/badge";
import { Button } from "@erp/ui/button";
import { Pagination } from "@erp/ui/pagination";
import { Sheet, DetailRow, DetailSection } from "@erp/ui/sheet";
import { ConfirmDialog } from "@erp/ui/dialog";
import { useToast } from "@erp/ui/toast";
import { PlusIcon, ReceiptIcon, SearchIcon, AlertTriangleIcon } from "@/components/icons";
import { SupplierInvoiceForm } from "./invoice-form";
import { formatMoney } from "@erp/ui/format";
import { cancelSupplierInvoiceAction, paySupplierInvoiceAction } from "./actions";

interface UninvoicedGrn {
  id: string;
  docNumber: string;
  supplierId: string;
  lines: { productVariantId: string; quantity: number; unitCost: number }[];
}

interface Invoice {
  id: string;
  branchId: string;
  supplierId: string;
  docNumber: string;
  supplierRefNumber: string | null;
  invoiceDate: string;
  dueDate: string;
  totalAmount: string;
  status: string;
  note: string | null;
  supplier: { name: string } | null;
  grn: { docNumber: string } | null;
  lines: { productVariantId: string; qty: string; unitCost: string; lineTotal: string }[];
  daysPastDue: number | null;
  amountDue: string;
}

function statusDisplay(i: Invoice): { label: string; tone: BadgeTone } {
  if (i.status === "unpaid" && (i.daysPastDue ?? 0) > 0) return { label: "Overdue", tone: "rose" };
  if (i.status === "partially_paid") return { label: "Partially paid", tone: "amber" };
  return { label: i.status.replace("_", " "), tone: toneForStatus(i.status) };
}

const PAGE_SIZE = 8;

export function SupplierInvoicesClient({
  invoices,
  branches,
  suppliers,
  variants,
  grns,
  canCreate,
  canCancel,
  canPay,
}: {
  invoices: Invoice[];
  branches: { id: string; name: string }[];
  suppliers: { id: string; label: string }[];
  variants: { id: string; label: string }[];
  grns: UninvoicedGrn[];
  canCreate: boolean;
  canCancel: boolean;
  canPay: boolean;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [confirmingPay, setConfirmingPay] = useState(false);
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const toast = useToast();

  const variantLabel = (id: string) => variants.find((v) => v.id === id)?.label ?? id;

  const filtered = useMemo(() => {
    return invoices.filter((i) => {
      if (statusFilter && i.status !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!i.docNumber.toLowerCase().includes(q) && !(i.supplier?.name ?? "").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [invoices, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageSafe = Math.min(page, totalPages);
  const pageRows = filtered.slice((pageSafe - 1) * PAGE_SIZE, pageSafe * PAGE_SIZE);

  function updateFilter(fn: () => void) {
    fn();
    setPage(1);
  }

  function handleCancel() {
    if (!selected) return;
    startTransition(async () => {
      const result = await cancelSupplierInvoiceAction(selected.id);
      if (result?.error) {
        toast(result.error, "error");
      } else {
        toast("Supplier invoice cancelled.", "success");
        setConfirmingCancel(false);
        setSelected(null);
      }
    });
  }

  function handlePay() {
    if (!selected) return;
    startTransition(async () => {
      const result = await paySupplierInvoiceAction(selected.id, selected.branchId, selected.supplierId, Number(selected.amountDue));
      if (result?.error) {
        toast(result.error, "error");
      } else {
        toast("Supplier invoice marked as paid.", "success");
        setConfirmingPay(false);
        setSelected(null);
      }
    });
  }

  return (
    <>
      {canCreate && (
        <div className="mb-6 flex justify-end">
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5">
            <PlusIcon className="h-4 w-4" />
            New supplier invoice
          </Button>
        </div>
      )}

      {grns.length > 0 && (
        <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-info-100 bg-info-50 px-4 py-3 text-sm text-info-700">
          <AlertTriangleIcon className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>
            {grns.length} goods receipt{grns.length === 1 ? "" : "s"} don&apos;t have a supplier invoice recorded yet —{" "}
            {grns.map((g) => g.docNumber).join(", ")}.
          </span>
        </div>
      )}

      <Card className="mb-4 flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[240px] flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => updateFilter(() => setSearch(e.target.value))}
            placeholder="Search by doc number or supplier…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => updateFilter(() => setStatusFilter(e.target.value))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        >
          <option value="">All statuses</option>
          <option value="unpaid">Unpaid</option>
          <option value="partially_paid">Partially paid</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </Card>

      {invoices.length === 0 ? (
        <Card>
          <EmptyState icon={<ReceiptIcon className="h-5 w-5" />} title="No supplier invoices yet." description="Record one when a bill comes in." />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState icon={<SearchIcon className="h-5 w-5" />} title="No matching invoices." description="Try a different search or filter." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Doc #</th>
                <th className="px-4 py-2.5">Supplier</th>
                <th className="px-4 py-2.5">Linked GRN</th>
                <th className="px-4 py-2.5">Due date</th>
                <th className="px-4 py-2.5 text-right">Total</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((i) => {
                const status = statusDisplay(i);
                return (
                  <tr
                    key={i.id}
                    onClick={() => setSelected(i)}
                    className="cursor-pointer border-t border-slate-100 transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-2.5 font-medium text-slate-900">{i.docNumber}</td>
                    <td className="px-4 py-2.5 text-slate-600">{i.supplier?.name}</td>
                    <td className="px-4 py-2.5 text-slate-500">{i.grn?.docNumber ?? "—"}</td>
                    <td className="px-4 py-2.5 text-slate-600">{i.dueDate}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">{formatMoney(i.totalAmount)}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pagination
            page={pageSafe}
            totalPages={totalPages}
            onChange={setPage}
            summary={`Showing ${(pageSafe - 1) * PAGE_SIZE + 1}–${Math.min(pageSafe * PAGE_SIZE, filtered.length)} of ${filtered.length}`}
          />
        </Card>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New supplier invoice"
        description="Record a bill owed to a supplier."
        icon={<ReceiptIcon className="h-4 w-4" />}
      >
        <SupplierInvoiceForm branches={branches} suppliers={suppliers} variants={variants} grns={grns} />
      </Sheet>

      <Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.docNumber ?? ""}
        description="Supplier invoice details"
        icon={<ReceiptIcon className="h-4 w-4" />}
        width="md"
      >
        {selected && (
          <>
            <DetailSection title="Overview">
              <DetailRow label="Status" value={<Badge tone={statusDisplay(selected).tone}>{statusDisplay(selected).label}</Badge>} />
              <DetailRow label="Supplier" value={selected.supplier?.name ?? "—"} />
              <DetailRow label="Linked GRN" value={selected.grn?.docNumber ?? "—"} />
              <DetailRow label="Supplier ref #" value={selected.supplierRefNumber ?? "—"} />
              <DetailRow label="Invoice date" value={selected.invoiceDate} />
              <DetailRow label="Due date" value={selected.dueDate} />
              <DetailRow label="Total" value={formatMoney(selected.totalAmount)} />
              {selected.note && <DetailRow label="Note" value={selected.note} />}
            </DetailSection>
            <DetailSection title="Line items">
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Unit cost</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.lines.map((l, i) => (
                      <tr key={i} className="border-t border-slate-100">
                        <td className="px-3 py-1.5">{variantLabel(l.productVariantId)}</td>
                        <td className="px-3 py-1.5 text-right">{Number(l.qty).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                        <td className="px-3 py-1.5 text-right">{Number(l.unitCost).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="px-3 py-1.5 text-right font-medium">{formatMoney(l.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </DetailSection>
            <div className="flex gap-2 px-5 py-4">
              {canPay && (selected.status === "unpaid" || selected.status === "partially_paid") && (
                <Button variant="accent" onClick={() => setConfirmingPay(true)}>
                  Mark as paid
                </Button>
              )}
              {canCancel && selected.status === "unpaid" && (
                <Button variant="destructive" onClick={() => setConfirmingCancel(true)}>
                  Cancel invoice
                </Button>
              )}
            </div>
          </>
        )}
      </Sheet>

      <ConfirmDialog
        open={confirmingCancel}
        title="Cancel this invoice?"
        description="This can't be undone. Only possible while it's still fully unpaid."
        confirmLabel="Cancel invoice"
        variant="destructive"
        pending={pending}
        onConfirm={handleCancel}
        onCancel={() => setConfirmingCancel(false)}
      />

      <ConfirmDialog
        open={confirmingPay}
        title="Mark this invoice as paid?"
        description="Only confirm this after the payment has actually been sent to the supplier. This records a full receipt against this invoice."
        confirmLabel="Mark as paid"
        pending={pending}
        onConfirm={handlePay}
        onCancel={() => setConfirmingPay(false)}
      />
    </>
  );
}
