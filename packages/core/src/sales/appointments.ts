import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { appointments } from "@erp/db/schema";

export const appointmentInput = z
  .object({
    participantType: z.enum(["customer", "supplier", "other"]).default("customer"),
    customerId: z.string().uuid().optional(),
    supplierId: z.string().uuid().optional(),
    branchId: z.string().uuid().optional(),
    otherParticipantName: z.string().max(200).optional(),
    title: z.string().min(1),
    scheduledAt: z.coerce.date(),
    endAt: z.coerce.date(),
    location: z.string().max(300).optional(),
    isRecurring: z.boolean().optional(),
    note: z.string().optional(),
  })
  .refine((v) => v.endAt > v.scheduledAt, { message: "End time must be after the start time", path: ["endAt"] })
  .refine((v) => (v.participantType === "customer" ? !!v.customerId : v.participantType === "supplier" ? !!v.supplierId : !!v.otherParticipantName), {
    message: "Select a participant",
    path: ["customerId"],
  });
export type AppointmentInput = z.infer<typeof appointmentInput>;

export async function listAppointments(tenantId: string, branchId?: string) {
  return db.query.appointments.findMany({
    where: branchId
      ? and(eq(appointments.tenantId, tenantId), eq(appointments.branchId, branchId))
      : eq(appointments.tenantId, tenantId),
    orderBy: desc(appointments.scheduledAt),
    with: { customer: true, supplier: true },
  });
}

export async function getAppointment(tenantId: string, appointmentId: string) {
  return db.query.appointments.findFirst({
    where: and(eq(appointments.id, appointmentId), eq(appointments.tenantId, tenantId)),
  });
}

export async function createAppointment(tenantId: string, input: AppointmentInput) {
  const [appointment] = await db
    .insert(appointments)
    .values({
      tenantId,
      participantType: input.participantType,
      customerId: input.participantType === "customer" ? input.customerId : null,
      supplierId: input.participantType === "supplier" ? input.supplierId : null,
      branchId: input.branchId,
      otherParticipantName: input.participantType === "other" ? input.otherParticipantName : null,
      title: input.title,
      scheduledAt: input.scheduledAt,
      endAt: input.endAt,
      location: input.location,
      isRecurring: input.isRecurring ?? false,
      note: input.note,
    })
    .returning();
  if (!appointment) throw new Error("Failed to create appointment");
  return appointment;
}

export async function setAppointmentStatus(
  tenantId: string,
  appointmentId: string,
  status: "completed" | "cancelled",
) {
  const existing = await db.query.appointments.findFirst({
    where: and(eq(appointments.id, appointmentId), eq(appointments.tenantId, tenantId)),
  });
  if (!existing) throw new Error("Appointment not found");
  if (existing.status !== "scheduled") throw new Error("Only a scheduled appointment can be updated");

  const [updated] = await db
    .update(appointments)
    .set({ status, updatedAt: new Date() })
    .where(eq(appointments.id, appointmentId))
    .returning();
  return updated;
}
