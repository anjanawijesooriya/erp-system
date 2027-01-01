"use server";

import { revalidatePath } from "next/cache";
import {
  createCustomFieldDefinition,
  customFieldDefinitionInput,
  setCustomFieldDefinitionActive,
} from "@erp/core/custom-fields";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { requireSession } from "@/lib/session";

// Where each registered entityType's records are edited, so a definition
// change revalidates the right page. Extend alongside CUSTOM_FIELD_ENTITY_TYPES.
const ENTITY_TYPE_ROUTES: Record<string, string> = {
  service_job: "/sales/service-jobs",
};

export async function createCustomFieldAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE);

  const optionsRaw = String(formData.get("options") ?? "");
  const options = optionsRaw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const parsed = customFieldDefinitionInput.safeParse({
    entityType: formData.get("entityType"),
    fieldKey: formData.get("fieldKey"),
    label: formData.get("label"),
    fieldType: formData.get("fieldType"),
    options: options.length > 0 ? options : undefined,
    required: formData.get("required") === "on",
    sortOrder: 0,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }
  if (parsed.data.fieldType === "select" && (!parsed.data.options || parsed.data.options.length < 2)) {
    return { error: "A select field needs at least 2 comma-separated options" };
  }

  try {
    await createCustomFieldDefinition(tenantId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create field — the key may already be in use" };
  }

  revalidatePath("/settings/custom-fields");
  if (ENTITY_TYPE_ROUTES[parsed.data.entityType]) revalidatePath(ENTITY_TYPE_ROUTES[parsed.data.entityType]!);
  return {};
}

export async function setCustomFieldActiveAction(id: string, isActive: boolean, entityType?: string) {
  const { tenantId, userId } = await requireSession();
  await assertCan(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE);
  await setCustomFieldDefinitionActive(tenantId, id, isActive);
  revalidatePath("/settings/custom-fields");
  if (entityType && ENTITY_TYPE_ROUTES[entityType]) revalidatePath(ENTITY_TYPE_ROUTES[entityType]!);
}
