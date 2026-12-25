import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { appointments } from "@erp/db/schema";

export const appointmentInput = z.object({
  customerId: z.string().uuid(),
  title: z.string().min(1),
  scheduledAt: z.coerce.date(),
  note: z.string().optional(),
});
export type AppointmentInput = z.infer<typeof appointmentInput>;

export async function listAppointments(tenantId: string) {
  return db.query.appointments.findMany({
    where: eq(appointments.tenantId, tenantId),
    orderBy: desc(appointments.scheduledAt),
    with: { customer: true },
  });
}

export async function createAppointment(tenantId: string, input: AppointmentInput) {
  const [appointment] = await db
    .insert(appointments)
    .values({
      tenantId,
      customerId: input.customerId,
      title: input.title,
      scheduledAt: input.scheduledAt,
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
