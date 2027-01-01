"use server";

import { revalidatePath } from "next/cache";
import {
  createEmployee,
  updateEmployee,
  employeeInput,
  terminateEmployee,
  linkEmployeeToUser,
  unlinkEmployeeFromUser,
  getEmployee,
} from "@erp/core/hr";
import { assertCan, PERMISSIONS } from "@erp/core/rbac";
import { assertModule } from "@erp/core/plans";
import { requireSession } from "@/lib/session";

export async function createEmployeeAction(
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertModule(tenantId, "payroll");

  const parsed = employeeInput.safeParse({
    branchId: formData.get("branchId"),
    linkedUserId: formData.get("linkedUserId") || undefined,
    employeeNumber: formData.get("employeeNumber"),
    name: formData.get("name"),
    nic: formData.get("nic") || undefined,
    phone: formData.get("phone") || undefined,
    designation: formData.get("designation") || undefined,
    dateOfJoining: formData.get("dateOfJoining"),
    basicSalary: formData.get("basicSalary"),
    fixedAllowances: formData.get("fixedAllowances") || 0,
    epfMemberNumber: formData.get("epfMemberNumber") || undefined,
    etfMemberNumber: formData.get("etfMemberNumber") || undefined,
    bankName: formData.get("bankName") || undefined,
    bankAccountNumber: formData.get("bankAccountNumber") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await assertCan(userId, PERMISSIONS.EMPLOYEE_MANAGE, { branchId: parsed.data.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  await createEmployee(tenantId, parsed.data);
  revalidatePath("/hr/employees");
  revalidatePath("/users");
  return {};
}

export async function updateEmployeeAction(
  employeeId: string,
  _prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertModule(tenantId, "payroll");

  const existing = await getEmployee(tenantId, employeeId);
  if (!existing) return { error: "Employee not found" };
  try {
    await assertCan(userId, PERMISSIONS.EMPLOYEE_MANAGE, { branchId: existing.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  const parsed = employeeInput.safeParse({
    branchId: formData.get("branchId"),
    employeeNumber: formData.get("employeeNumber"),
    name: formData.get("name"),
    nic: formData.get("nic") || undefined,
    phone: formData.get("phone") || undefined,
    designation: formData.get("designation") || undefined,
    dateOfJoining: formData.get("dateOfJoining"),
    basicSalary: formData.get("basicSalary"),
    fixedAllowances: formData.get("fixedAllowances") || 0,
    epfMemberNumber: formData.get("epfMemberNumber") || undefined,
    etfMemberNumber: formData.get("etfMemberNumber") || undefined,
    bankName: formData.get("bankName") || undefined,
    bankAccountNumber: formData.get("bankAccountNumber") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await assertCan(userId, PERMISSIONS.EMPLOYEE_MANAGE, { branchId: parsed.data.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await updateEmployee(tenantId, employeeId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update employee" };
  }
  revalidatePath("/hr/employees");
  return {};
}

export async function unlinkEmployeeFromUserAction(employeeId: string): Promise<{ error?: string }> {
  const { tenantId, userId } = await requireSession();
  await assertModule(tenantId, "payroll");

  const existing = await getEmployee(tenantId, employeeId);
  if (!existing) return { error: "Employee not found" };
  try {
    await assertCan(userId, PERMISSIONS.EMPLOYEE_MANAGE, { branchId: existing.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await unlinkEmployeeFromUser(tenantId, employeeId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to remove from payroll" };
  }
  revalidatePath("/hr/employees");
  revalidatePath("/users");
  return {};
}

export async function linkEmployeeToUserAction(employeeId: string, userId: string): Promise<{ error?: string }> {
  const { tenantId, userId: actorId } = await requireSession();
  await assertModule(tenantId, "payroll");

  const existing = await getEmployee(tenantId, employeeId);
  if (!existing) return { error: "Employee not found" };
  try {
    await assertCan(actorId, PERMISSIONS.EMPLOYEE_MANAGE, { branchId: existing.branchId });
  } catch {
    return { error: "You don't have access to that branch." };
  }

  try {
    await linkEmployeeToUser(tenantId, employeeId, userId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to link employee" };
  }
  revalidatePath("/hr/employees");
  revalidatePath("/users");
  return {};
}

export async function terminateEmployeeAction(employeeId: string, dateOfLeaving: string) {
  const { tenantId, userId } = await requireSession();
  await assertModule(tenantId, "payroll");
  const existing = await getEmployee(tenantId, employeeId);
  if (!existing) throw new Error("Employee not found");
  await assertCan(userId, PERMISSIONS.EMPLOYEE_MANAGE, { branchId: existing.branchId });
  await terminateEmployee(tenantId, employeeId, dateOfLeaving);
  revalidatePath("/hr/employees");
}
