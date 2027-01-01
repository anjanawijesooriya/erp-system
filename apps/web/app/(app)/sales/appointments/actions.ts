"use server";

import { revalidatePath } from "next/cache";
import { appointmentInput, createAppointment, getAppointment, setAppointmentStatus } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createAppointmentAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "appointments");
  try {
    await assertCan(userId, PERMISSIONS.APPOINTMENT_MANAGE, { branchId: (formData.get("branchId") as string) || undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const parsed = appointmentInput.safeParse({
    participantType: formData.get("participantType") || "customer",
    customerId: formData.get("customerId") || undefined,
    supplierId: formData.get("supplierId") || undefined,
    branchId: formData.get("branchId") || undefined,
    otherParticipantName: formData.get("otherParticipantName") || undefined,
    title: formData.get("title"),
    scheduledAt: formData.get("scheduledAt"),
    endAt: formData.get("endAt"),
    location: formData.get("location") || undefined,
    isRecurring: formData.get("isRecurring") === "on",
    note: formData.get("note") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await createAppointment(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create appointment" };
  }

  revalidatePath("/sales/appointments");
  return {};
}

export async function setAppointmentStatusAction(
  appointmentId: string,
  status: "completed" | "cancelled",
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "appointments");

  const appointment = await getAppointment(tenantId, appointmentId);
  if (!appointment) return { error: "Appointment not found" };
  try {
    await assertCan(userId, PERMISSIONS.APPOINTMENT_MANAGE, { branchId: appointment.branchId ?? undefined });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await setAppointmentStatus(tenantId, appointmentId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update appointment" };
  }

  revalidatePath("/sales/appointments");
  return {};
}
