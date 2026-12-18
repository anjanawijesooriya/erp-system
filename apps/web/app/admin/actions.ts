"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logAdminTenantAccess } from "@erp/core/platform-admin";
import { updateBilling } from "@erp/core/plans";
import { updateIssueStatusAsAdmin } from "@erp/core/pilot";
import { clearAdminSession } from "@/lib/admin-session";
import { requireAdmin } from "@/lib/require-admin";

const billingInput = z.object({
  tenantId: z.string().uuid(),
  plan: z.enum(["pos", "business", "erp"]),
  status: z.enum(["trialing", "active", "past_due", "canceled"]),
  billingCycle: z.enum(["monthly", "lifetime"]),
  amount: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d+(\.\d{1,2})?$/.test(v), "Amount must be a number like 4500 or 4500.00")
    .optional(),
  currency: z.string().trim().min(1).max(10),
  currentPeriodEnd: z.string().trim().optional(),
});

export async function updateBillingAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  await requireAdmin();

  const parsed = billingInput.safeParse({
    tenantId: formData.get("tenantId"),
    plan: formData.get("plan"),
    status: formData.get("status"),
    billingCycle: formData.get("billingCycle"),
    amount: formData.get("amount") || "",
    currency: formData.get("currency"),
    currentPeriodEnd: formData.get("currentPeriodEnd") || "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  await updateBilling(parsed.data.tenantId, {
    plan: parsed.data.plan,
    status: parsed.data.status,
    billingCycle: parsed.data.billingCycle,
    amount: parsed.data.amount,
    currency: parsed.data.currency,
    currentPeriodEnd: parsed.data.currentPeriodEnd,
  });
  revalidatePath("/admin");
  return {};
}

export async function viewTenantAction(tenantId: string) {
  const admin = await requireAdmin();
  await logAdminTenantAccess(admin.adminId, admin.email, tenantId);
  revalidatePath("/admin");
}

export async function adminUpdateIssueStatusAction(
  issueId: string,
  status: "open" | "in_progress" | "resolved" | "closed",
) {
  await requireAdmin();
  await updateIssueStatusAsAdmin(issueId, status);
  revalidatePath("/admin");
}

export async function adminLogoutAction() {
  await clearAdminSession();
  redirect("/admin/login");
}
