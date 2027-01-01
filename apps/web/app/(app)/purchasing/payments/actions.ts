"use server";

import { revalidatePath } from "next/cache";
import { createSupplierPayment, supplierPaymentInput } from "@erp/core/purchasing";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

export async function createSupplierPaymentAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  try {
    await assertCan(userId, PERMISSIONS.SUPPLIER_PAYMENT_CREATE, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const allocationsRaw = formData.get("allocations");
  let allocations: unknown;
  try {
    allocations = allocationsRaw ? JSON.parse(allocationsRaw as string) : undefined;
  } catch {
    return { error: "Invalid bill selection." };
  }

  const parsed = supplierPaymentInput.safeParse({
    branchId: formData.get("branchId"),
    supplierId: formData.get("supplierId"),
    invoiceId: formData.get("invoiceId") || undefined,
    allocations,
    paymentDate: formData.get("paymentDate"),
    method: formData.get("method"),
    amount: formData.get("amount") || undefined,
    note: formData.get("note") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createSupplierPayment(tenantId, userId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create payment" };
  }

  revalidatePath("/purchasing/payments");
  revalidatePath("/purchasing/invoices");
  revalidatePath("/purchasing/payables");
  return {};
}
