"use server";

import { revalidatePath } from "next/cache";
import { createSalesOrder, salesOrderInput, cancelSalesOrder, convertSalesOrderToInvoice, getSalesOrder } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createSalesOrderAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.SALES_ORDER_CREATE, { branchId: (formData.get("branchId") as string) || undefined });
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

  const parsed = salesOrderInput.safeParse({
    branchId: formData.get("branchId"),
    customerId: formData.get("customerId"),
    orderDate: formData.get("orderDate"),
    note: formData.get("note") || undefined,
    discountPercent: formData.get("discountPercent") || undefined,
    extraChargeAmount: formData.get("extraChargeAmount") || undefined,
    lines,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createSalesOrder(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create sales order" };
  }

  revalidatePath("/sales/orders");
  return {};
}

export async function convertSalesOrderToInvoiceAction(salesOrderId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();

  const order = await getSalesOrder(tenantId, salesOrderId);
  if (!order) return { error: "Sales order not found" };
  try {
    await assertCan(userId, PERMISSIONS.SALES_INVOICE_CREATE, { branchId: order.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await convertSalesOrderToInvoice(tenantId, userId, salesOrderId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to convert sales order to invoice" };
  }

  revalidatePath("/sales/orders");
  revalidatePath("/sales/invoices");
  return {};
}

export async function cancelSalesOrderAction(salesOrderId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();

  const order = await getSalesOrder(tenantId, salesOrderId);
  if (!order) return { error: "Sales order not found" };
  try {
    await assertCan(userId, PERMISSIONS.SALES_ORDER_CANCEL, { branchId: order.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await cancelSalesOrder(tenantId, salesOrderId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to cancel sales order" };
  }

  revalidatePath("/sales/orders");
  return {};
}
