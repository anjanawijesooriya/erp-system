"use server";

import { revalidatePath } from "next/cache";
import { createServiceJob, serviceJobInput, setServiceJobStatus } from "@erp/core/sales";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertFeature } from "@erp/core/plans";
import { listCustomFieldDefinitions, parseCustomFieldValues } from "@erp/core/custom-fields";
import { requireSession } from "@/lib/session";

export async function createServiceJobAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "service_jobs");
  await assertCan(userId, PERMISSIONS.SERVICE_JOB_MANAGE);

  const parsed = serviceJobInput.safeParse({
    customerId: formData.get("customerId"),
    itemDescription: formData.get("itemDescription"),
    note: formData.get("note") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  const definitions = await listCustomFieldDefinitions(tenantId, "service_job");
  const customFields = parseCustomFieldValues(definitions, Object.fromEntries(formData.entries()));
  if (customFields.error) {
    return { error: customFields.error };
  }

  try {
    await createServiceJob(tenantId, parsed.data, customFields.values);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create service job" };
  }

  revalidatePath("/sales/service-jobs");
  return {};
}

export async function setServiceJobStatusAction(
  jobId: string,
  status: "in_progress" | "completed" | "cancelled",
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertFeature(tenantId, "service_jobs");
  await assertCan(userId, PERMISSIONS.SERVICE_JOB_MANAGE);

  try {
    await setServiceJobStatus(tenantId, jobId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update service job" };
  }

  revalidatePath("/sales/service-jobs");
  return {};
}
