import { boolean, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * Tenant-configurable extra fields on an entity, so one module (e.g.
 * service jobs) can flex per tenant's actual business — vehicle plate for
 * an auto-repair shop, device IMEI for an electronics-repair shop — without
 * hardcoding one industry's fields. `entityType` is a free string rather
 * than a fixed enum so a new entity can opt in without a migration; each
 * caller (see packages/core/src/custom-fields) declares which entityType
 * string it reads. Values are stored on the entity's own row in a
 * `customFieldValues` jsonb column (see serviceJobs in verticals2.ts),
 * keyed by `fieldKey` — not a separate EAV values table — matching the
 * existing `productVariants.attributes` jsonb precedent.
 */
export const customFieldTypeEnum = pgEnum("custom_field_type", ["text", "number", "date", "select"]);

export const customFieldDefinitions = pgTable(
  "custom_field_definitions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    entityType: text("entity_type").notNull(),
    fieldKey: text("field_key").notNull(), // slug used as the jsonb key, e.g. "vehicle_plate"
    label: text("label").notNull(),
    fieldType: customFieldTypeEnum("field_type").notNull().default("text"),
    options: jsonb("options"), // string[] — only meaningful when fieldType = "select"
    required: boolean("required").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("custom_field_definitions_tenant_entity_key_idx").on(table.tenantId, table.entityType, table.fieldKey)],
);
