/**
 * Pure constants/types for custom fields, split out of index.ts so client
 * components can import them without pulling in `db` (and therefore the
 * `postgres` driver, which isn't bundleable for the browser).
 */
export const CUSTOM_FIELD_ENTITY_TYPES = ["service_job"] as const;
export type CustomFieldEntityType = (typeof CUSTOM_FIELD_ENTITY_TYPES)[number];

export const CUSTOM_FIELD_ENTITY_LABELS: Record<CustomFieldEntityType, string> = {
  service_job: "Service jobs",
};

export const customFieldTypes = ["text", "number", "date", "select"] as const;
export type CustomFieldType = (typeof customFieldTypes)[number];
