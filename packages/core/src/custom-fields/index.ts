import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { customFieldDefinitions } from "@erp/db/schema";
import { CUSTOM_FIELD_ENTITY_TYPES, customFieldTypes, type CustomFieldType, type CustomFieldEntityType } from "./constants";

export * from "./constants";

export const customFieldDefinitionInput = z.object({
  entityType: z.enum(CUSTOM_FIELD_ENTITY_TYPES),
  fieldKey: z
    .string()
    .min(1)
    .max(60)
    .regex(/^[a-z][a-z0-9_]*$/, "Lowercase letters, numbers and underscores only, starting with a letter"),
  label: z.string().min(1).max(120),
  fieldType: z.enum(customFieldTypes),
  options: z.array(z.string().min(1)).optional(),
  required: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});
export type CustomFieldDefinitionInput = z.infer<typeof customFieldDefinitionInput>;

export async function listCustomFieldDefinitions(tenantId: string, entityType: CustomFieldEntityType, onlyActive = true) {
  return db.query.customFieldDefinitions.findMany({
    where: onlyActive
      ? and(eq(customFieldDefinitions.tenantId, tenantId), eq(customFieldDefinitions.entityType, entityType), eq(customFieldDefinitions.isActive, true))
      : and(eq(customFieldDefinitions.tenantId, tenantId), eq(customFieldDefinitions.entityType, entityType)),
    orderBy: (f, { asc: asc_ }) => [asc_(f.sortOrder), asc_(f.createdAt)],
  });
}

export async function createCustomFieldDefinition(tenantId: string, input: CustomFieldDefinitionInput) {
  const [row] = await db
    .insert(customFieldDefinitions)
    .values({
      tenantId,
      entityType: input.entityType,
      fieldKey: input.fieldKey,
      label: input.label,
      fieldType: input.fieldType,
      options: input.fieldType === "select" ? input.options ?? [] : null,
      required: input.required,
      sortOrder: input.sortOrder,
    })
    .returning();
  return row;
}

export async function setCustomFieldDefinitionActive(tenantId: string, id: string, isActive: boolean) {
  const [row] = await db
    .update(customFieldDefinitions)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(customFieldDefinitions.id, id), eq(customFieldDefinitions.tenantId, tenantId)))
    .returning();
  if (!row) throw new Error("Custom field definition not found");
  return row;
}

/**
 * Builds a zod schema for an entity's custom-field *values* from its active
 * definitions, so a module can validate what it receives (e.g. from a
 * form) the same way for every tenant, whatever fields they've defined.
 */
export function buildCustomFieldValuesSchema(definitions: { fieldKey: string; fieldType: CustomFieldType; required: boolean; options: unknown }[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const def of definitions) {
    let field: z.ZodTypeAny;
    if (def.fieldType === "number") field = z.coerce.number();
    else if (def.fieldType === "date") field = z.string().min(1);
    else if (def.fieldType === "select") field = z.enum((Array.isArray(def.options) ? def.options : [""]) as [string, ...string[]]);
    else field = z.string();

    shape[def.fieldKey] = def.required ? field : field.optional().or(z.literal(""));
  }
  return z.object(shape);
}

/** Parses raw form values (all strings) for an entity's active custom fields, returning a clean values record ready to store. */
export function parseCustomFieldValues(
  definitions: { fieldKey: string; fieldType: CustomFieldType; required: boolean; options: unknown }[],
  raw: Record<string, unknown>,
) {
  const input: Record<string, string> = {};
  for (const def of definitions) {
    const v = raw[`cf_${def.fieldKey}`];
    input[def.fieldKey] = typeof v === "string" ? v : "";
  }
  const schema = buildCustomFieldValuesSchema(definitions);
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  }
  const values: Record<string, string | number> = {};
  for (const def of definitions) {
    const v = (parsed.data as Record<string, string>)[def.fieldKey];
    if (v === undefined || v === "") continue;
    values[def.fieldKey] = def.fieldType === "number" ? Number(v) : v;
  }
  return { values };
}
