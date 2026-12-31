"use server";

import { revalidatePath } from "next/cache";
import { getPayrollRun, markPayrollPaid, runPayroll } from "@erp/core/hr";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertModule } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function runPayrollAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertModule(tenantId, "payroll");

  const branchId = String(formData.get("branchId") ?? "");
  const periodYear = Number(formData.get("periodYear"));
  const periodMonth = Number(formData.get("periodMonth"));
  if (!branchId || !periodYear || !periodMonth) {
    return { error: "Branch and period are required" };
  }
  const employeeIds = formData.getAll("employeeIds").map(String);

  try {
    await assertCan(userId, PERMISSIONS.PAYROLL_PROCESS, { branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await runPayroll(tenantId, branchId, userId, periodYear, periodMonth, employeeIds);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to run payroll" };
  }
  revalidatePath("/hr/payroll");
  return {};
}

export async function markPayrollPaidAction(payrollRunId: string, payFromAccountCode: "1000" | "1010") {
  const { tenantId, userId } = await requireSession();
  await assertModule(tenantId, "payroll");

  const run = await getPayrollRun(tenantId, payrollRunId);
  if (!run) throw new Error("Payroll run not found");
  await assertCan(userId, PERMISSIONS.PAYROLL_PROCESS, { branchId: run.branchId });

  await markPayrollPaid(tenantId, userId, payrollRunId, payFromAccountCode);
  revalidatePath("/hr/payroll");
  revalidatePath(`/hr/payroll/${payrollRunId}`);
}
