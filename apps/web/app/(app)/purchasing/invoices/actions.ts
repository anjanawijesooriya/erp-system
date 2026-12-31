"use server";

import { revalidatePath } from "next/cache";
import { createSupplierInvoice, supplierInvoiceInput, cancelSupplierInvoice, createSupplierPayment, getSupplierInvoice } from "@erp/core/purchasing";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createSupplierInvoiceAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.SUPPLIER_INVOICE_CREATE, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const linesRaw = formData.get("lines");
  let lines: unknown;
  try {
    lines = JSON.parse(typeof linesRaw === "string" ? linesRaw : "[]");
  } catch {
    return { error: "Invalid line items." };
  }

  const parsed = supplierInvoiceInput.safeParse({
    branchId: formData.get("branchId"),
    supplierId: formData.get("supplierId"),
    grnId: formData.get("grnId") || undefined,
    supplierRefNumber: formData.get("supplierRefNumber") || undefined,
    invoiceDate: formData.get("invoiceDate"),
    note: formData.get("note") || undefined,
    lines,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createSupplierInvoice(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create supplier invoice" };
  }

  revalidatePath("/purchasing/invoices");
  revalidatePath("/purchasing/payables");
  return {};
}

/**
 * Pays one supplier invoice in full, targeted by `invoiceId` — mirrors
 * `markSalesInvoicePaidAction` on the sales side. `createSupplierPayment`
 * already supports targeting a specific invoice (settled first regardless
 * of due date), so this just needs to supply the right amount: whatever's
 * still outstanding on that one invoice.
 */
export async function paySupplierInvoiceAction(
  invoiceId: string,
  _branchId: string,
  supplierId: string,
  amountDue: number,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();

  const invoice = await getSupplierInvoice(tenantId, invoiceId);
  if (!invoice) return { error: "Supplier invoice not found" };
  try {
    await assertCan(userId, PERMISSIONS.SUPPLIER_PAYMENT_CREATE, { branchId: invoice.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  if (amountDue <= 0) return { error: "This invoice is already fully paid" };

  try {
    await createSupplierPayment(tenantId, userId, {
      branchId: invoice.branchId,
      supplierId,
      invoiceId,
      amount: amountDue,
      paymentDate: new Date().toISOString().slice(0, 10),
      method: "bank",
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to mark invoice as paid" };
  }

  revalidatePath("/purchasing/invoices");
  revalidatePath("/purchasing/payables");
  revalidatePath("/purchasing/payments");
  return {};
}

export async function cancelSupplierInvoiceAction(invoiceId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();

  const invoice = await getSupplierInvoice(tenantId, invoiceId);
  if (!invoice) return { error: "Supplier invoice not found" };
  try {
    await assertCan(userId, PERMISSIONS.SUPPLIER_INVOICE_CANCEL, { branchId: invoice.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await cancelSupplierInvoice(tenantId, userId, invoiceId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to cancel supplier invoice" };
  }

  revalidatePath("/purchasing/invoices");
  revalidatePath("/purchasing/payables");
  return {};
}
