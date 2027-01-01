"use server";

import { revalidatePath } from "next/cache";
import { createSalesInvoice, salesInvoiceInput, voidSalesInvoice, markSalesInvoicePaid, getSalesInvoice } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createSalesInvoiceAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  const branchId = (formData.get("branchId") as string) || undefined;
  try {
    await assertCan(userId, PERMISSIONS.SALES_INVOICE_CREATE, { branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const linesRaw = formData.get("lines");
  let lines: unknown;
  try {
    const parsedLines = JSON.parse(typeof linesRaw === "string" ? linesRaw : "[]");
    lines = Array.isArray(parsedLines)
      ? parsedLines.map((l: { productVariantId: string; quantity: number; unitCost: number }) => ({
          productVariantId: l.productVariantId,
          quantity: l.quantity,
          unitPrice: l.unitCost,
        }))
      : parsedLines;
  } catch {
    return { error: "Invalid line items." };
  }

  const parsed = salesInvoiceInput.safeParse({
    branchId: formData.get("branchId"),
    warehouseId: formData.get("warehouseId") || undefined,
    customerId: formData.get("customerId"),
    projectId: formData.get("projectId") || undefined,
    invoiceDate: formData.get("invoiceDate"),
    note: formData.get("note") || undefined,
    discountPercent: formData.get("discountPercent") || undefined,
    extraChargeAmount: formData.get("extraChargeAmount") || undefined,
    lines,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createSalesInvoice(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create sales invoice" };
  }

  revalidatePath("/sales/invoices");
  revalidatePath("/sales/receivables");
  return {};
}

export async function markSalesInvoicePaidAction(invoiceId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();

  const invoice = await getSalesInvoice(tenantId, invoiceId);
  if (!invoice) return { error: "Sales invoice not found" };
  try {
    await assertCan(userId, PERMISSIONS.SALES_PAYMENT_CREATE, { branchId: invoice.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await markSalesInvoicePaid(tenantId, userId, invoiceId, {
      paymentDate: new Date().toISOString().slice(0, 10),
      method: "bank",
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to mark invoice as paid" };
  }

  revalidatePath("/sales/invoices");
  revalidatePath(`/sales/invoices/${invoiceId}`);
  revalidatePath("/sales/receivables");
  revalidatePath("/sales/payments");
  return {};
}

export async function voidSalesInvoiceAction(invoiceId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();

  const invoice = await getSalesInvoice(tenantId, invoiceId);
  if (!invoice) return { error: "Sales invoice not found" };
  try {
    await assertCan(userId, PERMISSIONS.SALES_INVOICE_VOID, { branchId: invoice.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await voidSalesInvoice(tenantId, userId, invoiceId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to void sales invoice" };
  }

  revalidatePath("/sales/invoices");
  revalidatePath(`/sales/invoices/${invoiceId}`);
  revalidatePath("/sales/receivables");
  return {};
}
