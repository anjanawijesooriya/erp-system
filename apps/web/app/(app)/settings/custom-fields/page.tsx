import { listCustomFieldDefinitions, CUSTOM_FIELD_ENTITY_TYPES } from "@erp/core/custom-fields";
import { can, PERMISSIONS } from "@erp/core/rbac";
import { PageHeader } from "@erp/ui/card";
import { requireSession } from "@/lib/session";
import { PackageIcon } from "@/components/icons";
import { CustomFieldsForm } from "./custom-fields-form";

export default async function CustomFieldsPage() {
  const { tenantId, userId } = await requireSession();
  const canManage = await can(userId, PERMISSIONS.TENANT_SETTINGS_MANAGE);

  const definitionsByEntity = Object.fromEntries(
    await Promise.all(
      CUSTOM_FIELD_ENTITY_TYPES.map(async (entityType) => [entityType, await listCustomFieldDefinitions(tenantId, entityType, false)] as const),
    ),
  );

  return (
    <main className="mx-auto max-w-4xl p-8">
      <PageHeader
        title="Custom fields"
        description="Extra fields your team fills in on top of the built-in ones — tailor a module to your actual business instead of a generic one-size-fits-all form."
        icon={<PackageIcon className="h-5 w-5" />}
      />

      {!canManage ? (
        <p className="text-sm text-slate-500">You don&apos;t have permission to change settings.</p>
      ) : (
        <CustomFieldsForm definitionsByEntity={definitionsByEntity} />
      )}
    </main>
  );
}
