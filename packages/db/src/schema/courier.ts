import { boolean, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";
import { courierProviderEnum } from "./verticals2";

/**
 * Credentials + defaults for a third-party courier (Fardar Express, Koombiyo,
 * DHL, ...), one row per tenant per provider. There is no live API client
 * behind this today — no real credentials or API docs for these couriers
 * were available when this was built — so `enabled` only gates whether the
 * provider shows as a choice on a delivery; booking and tracking numbers are
 * entered manually once staff have booked the parcel on the courier's own
 * portal. The fields mirror what each courier's own dashboard asks for, so a
 * later real integration can read this table instead of changing the UI.
 */
export const courierIntegrations = pgTable(
  "courier_integrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    provider: courierProviderEnum("provider").notNull(),
    enabled: boolean("enabled").notNull().default(false),
    clientId: text("client_id"),
    apiKey: text("api_key"),
    defaultParcelWeightKg: numeric("default_parcel_weight_kg", { precision: 8, scale: 2 }),
    defaultParcelDescription: text("default_parcel_description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("courier_integrations_tenant_provider_idx").on(table.tenantId, table.provider)],
);
