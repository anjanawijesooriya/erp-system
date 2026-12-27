import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { courierIntegrations } from "@erp/db/schema";

export const COURIER_PROVIDERS = ["fardar", "koombiyo", "dhl"] as const;
export type CourierProvider = (typeof COURIER_PROVIDERS)[number];

export const COURIER_PROVIDER_LABELS: Record<CourierProvider, string> = {
  fardar: "Fardar Express",
  koombiyo: "Koombiyo Delivery",
  dhl: "DHL Express",
};

export const courierIntegrationInput = z.object({
  provider: z.enum(COURIER_PROVIDERS),
  enabled: z.boolean(),
  clientId: z.string().max(200).optional(),
  apiKey: z.string().max(200).optional(),
  defaultParcelWeightKg: z.coerce.number().positive().optional(),
  defaultParcelDescription: z.string().max(200).optional(),
});
export type CourierIntegrationInput = z.infer<typeof courierIntegrationInput>;

/**
 * Always returns one row per known provider (fardar/koombiyo/dhl), defaulting
 * to a disabled, unconfigured row when the tenant hasn't saved one yet — so
 * the Settings page always has all three cards to render, matching AsipBook's
 * own Integration Settings layout.
 */
export async function listCourierIntegrations(tenantId: string) {
  const rows = await db.query.courierIntegrations.findMany({ where: eq(courierIntegrations.tenantId, tenantId) });

  return COURIER_PROVIDERS.map((provider) => {
    const existing = rows.find((r) => r.provider === provider);
    return (
      existing ?? {
        id: null,
        tenantId,
        provider,
        enabled: false,
        clientId: null,
        apiKey: null,
        defaultParcelWeightKg: null,
        defaultParcelDescription: null,
      }
    );
  });
}

export async function upsertCourierIntegration(tenantId: string, input: CourierIntegrationInput) {
  const existing = await db.query.courierIntegrations.findFirst({
    where: and(eq(courierIntegrations.tenantId, tenantId), eq(courierIntegrations.provider, input.provider)),
  });

  const values = {
    enabled: input.enabled,
    clientId: input.clientId || null,
    apiKey: input.apiKey || null,
    defaultParcelWeightKg: input.defaultParcelWeightKg?.toString() ?? null,
    defaultParcelDescription: input.defaultParcelDescription || null,
    updatedAt: new Date(),
  };

  if (existing) {
    const [updated] = await db
      .update(courierIntegrations)
      .set(values)
      .where(eq(courierIntegrations.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(courierIntegrations)
    .values({ tenantId, provider: input.provider, ...values })
    .returning();
  return created;
}

export async function listEnabledCourierProviders(tenantId: string) {
  const rows = await db.query.courierIntegrations.findMany({
    where: and(eq(courierIntegrations.tenantId, tenantId), eq(courierIntegrations.enabled, true)),
  });
  return rows.map((r) => r.provider);
}
