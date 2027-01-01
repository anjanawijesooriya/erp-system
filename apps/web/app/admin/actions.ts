"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { z } from "zod";
import {
  deleteTenant,
  extendTenantTrial,
  logAdminImpersonationStart,
  logAdminTenantAccess,
  pickImpersonationTarget,
  setPlatformMaintenance,
  setTenantLocked,
  setTenantMaintenance,
} from "@erp/core/platform-admin";
import { updateBilling } from "@erp/core/plans";
import { updateIssueStatusAsAdmin } from "@erp/core/pilot";
import { signIn } from "@/auth";
import { clearAdminSession } from "@/lib/admin-session";
import { createImpersonationToken } from "@/lib/impersonation";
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
  const admin = await requireAdmin();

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
    recordedBy: admin.email,
  });
  revalidatePath("/admin");
  revalidatePath("/admin/payments");
  return {};
}

export async function viewTenantAction(tenantId: string) {
  const admin = await requireAdmin();
  await logAdminTenantAccess(admin.adminId, admin.email, tenantId);
  revalidatePath("/admin");
}

/**
 * Real session impersonation: signs the admin in as one of the tenant's
 * users (preferring the Owner) via a short-lived signed token instead of
 * their password — see lib/impersonation.ts for the token and the
 * `impersonationToken` branch in auth.ts for how it's redeemed. The
 * platform admin's own `admin_session` cookie is untouched (separate
 * cookie, separate auth system), so "Return to admin" just needs to end
 * this NextAuth session, not re-authenticate as admin.
 */
export async function startImpersonationAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const admin = await requireAdmin();

  const parsed = z.string().uuid().safeParse(formData.get("tenantId"));
  if (!parsed.success) {
    return { error: "Invalid tenant." };
  }
  const tenantId = parsed.data;

  const target = await pickImpersonationTarget(tenantId);
  if (!target) {
    return { error: "This tenant has no active user to view as." };
  }

  await logAdminImpersonationStart(admin.adminId, admin.email, tenantId, target.id);

  const token = createImpersonationToken({
    adminId: admin.adminId,
    adminEmail: admin.email,
    tenantId,
    userId: target.id,
  });

  try {
    await signIn("credentials", { impersonationToken: token, redirectTo: "/dashboard" });
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "Could not start the impersonated session." };
    }
    throw err;
  }
  return {};
}

export async function adminUpdateIssueStatusAction(
  issueId: string,
  status: "open" | "in_progress" | "resolved" | "closed",
) {
  await requireAdmin();
  await updateIssueStatusAsAdmin(issueId, status);
  revalidatePath("/admin");
}

export async function lockTenantAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const tenantId = z.string().uuid().parse(formData.get("tenantId"));
  const reason = (formData.get("reason") as string | null)?.trim() || undefined;
  await setTenantLocked(tenantId, true, { adminId: admin.adminId, adminEmail: admin.email, reason });
  revalidatePath("/admin");
  return {};
}

export async function unlockTenantAction(tenantId: string) {
  const admin = await requireAdmin();
  await setTenantLocked(tenantId, false, { adminId: admin.adminId, adminEmail: admin.email });
  revalidatePath("/admin");
}

export async function extendTrialAction(tenantId: string) {
  const admin = await requireAdmin();
  await extendTenantTrial(tenantId, { adminId: admin.adminId, adminEmail: admin.email });
  revalidatePath("/admin");
}

export async function deleteTenantAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const tenantId = z.string().uuid().parse(formData.get("tenantId"));
  const tenantName = String(formData.get("tenantName") ?? "");
  const tenantSlug = String(formData.get("tenantSlug") ?? "");
  const confirmation = String(formData.get("confirmSlug") ?? "").trim();
  if (confirmation !== tenantSlug) {
    return { error: "Type the tenant's slug exactly to confirm deletion." };
  }
  await deleteTenant(tenantId, { adminId: admin.adminId, adminEmail: admin.email, tenantName, tenantSlug });
  revalidatePath("/admin");
  return {};
}

const maintenanceInput = z.object({
  tenantId: z.string().uuid().optional(),
  enabled: z.enum(["on", "off"]),
  message: z.string().trim().optional(),
  until: z.string().trim().optional(),
});

export async function setTenantMaintenanceAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const parsed = maintenanceInput.safeParse({
    tenantId: formData.get("tenantId") || undefined,
    enabled: formData.get("enabled"),
    message: formData.get("message") || undefined,
    until: formData.get("until") || undefined,
  });
  if (!parsed.success || !parsed.data.tenantId) {
    return { error: "Invalid input." };
  }
  await setTenantMaintenance(parsed.data.tenantId, {
    enabled: parsed.data.enabled === "on",
    message: parsed.data.message,
    until: parsed.data.until ? new Date(parsed.data.until) : null,
    adminId: admin.adminId,
    adminEmail: admin.email,
  });
  revalidatePath("/admin");
  return {};
}

export async function setPlatformMaintenanceAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const parsed = maintenanceInput.safeParse({
    enabled: formData.get("enabled"),
    message: formData.get("message") || undefined,
    until: formData.get("until") || undefined,
  });
  if (!parsed.success) {
    return { error: "Invalid input." };
  }
  await setPlatformMaintenance({
    enabled: parsed.data.enabled === "on",
    message: parsed.data.message,
    until: parsed.data.until ? new Date(parsed.data.until) : null,
    adminId: admin.adminId,
    adminEmail: admin.email,
  });
  revalidatePath("/admin");
  return {};
}

export async function adminLogoutAction() {
  await clearAdminSession();
  redirect("/admin/login");
}
