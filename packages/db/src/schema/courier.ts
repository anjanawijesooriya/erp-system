import { boolean, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";
import { courierProviderEnum } from "./verticals2";

/**
 * Credentials + defaults for a third-party courier (Fardar Express, Koombiyo,
 * DHL), one row per tenant per provider. Fardar and Koombiyo have no public,
 * trustworthy API documentation (what exists is unofficial/community
 * reverse-engineering), so for those two `enabled` only gates whether the
 * provider is selectable on a shipment — booking stays manual-entry.
 *
 * DHL Express is different: its MyDHL API is a real, publicly documented
 * REST API (developer.dhl.com), so for provider "dhl" this row also drives
 * a live integration (see ../core/src/sales/dhl.ts) — clientId/apiKey hold
 * the DHL API key/secret (HTTP Basic auth), accountNumber the DHL Express
 * account number, and the shipper* columns are the fixed "ship from"
 * address tied to that account (configured once here, not re-entered per
 * shipment).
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
    // DHL-only fields below — null/unused for fardar and koombiyo.
    accountNumber: text("account_number"),
    sandboxMode: boolean("sandbox_mode").notNull().default(true),
    shipperName: text("shipper_name"),
    shipperPhone: text("shipper_phone"),
    shipperEmail: text("shipper_email"),
    shipperAddressLine: text("shipper_address_line"),
    shipperCity: text("shipper_city"),
    shipperPostalCode: text("shipper_postal_code"),
    shipperCountryCode: text("shipper_country_code"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("courier_integrations_tenant_provider_idx").on(table.tenantId, table.provider)],
);
