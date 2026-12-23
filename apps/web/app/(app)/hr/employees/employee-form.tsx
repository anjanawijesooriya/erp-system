"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@erp/ui/button";
import { Label } from "@erp/ui/input";
import { FormBody, FormFooter, FormSectionLabel } from "@erp/ui/form";
import { useToast } from "@erp/ui/toast";
import { PlusIcon } from "@/components/icons";
import { createEmployeeAction, updateEmployeeAction } from "./actions";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

export interface EditableEmployee {
  id: string;
  branchId: string;
  employeeNumber: string;
  name: string;
  nic: string | null;
  phone: string | null;
  designation: string | null;
  dateOfJoining: string;
  basicSalary: string;
  fixedAllowances: string;
  epfMemberNumber: string | null;
  etfMemberNumber: string | null;
  bankName: string | null;
  bankAccountNumber: string | null;
}

export function EmployeeForm({
  branches,
  onDone,
  initialName,
  initialLinkedUserId,
  employee,
}: {
  branches: { id: string; name: string }[];
  onDone: () => void;
  initialName?: string;
  initialLinkedUserId?: string;
  employee?: EditableEmployee;
}) {
  const action = employee ? updateEmployeeAction.bind(null, employee.id) : createEmployeeAction;
  const [state, formAction, pending] = useActionState(action, undefined);
  const toast = useToast();
  const wasPending = useRef(false);

  useEffect(() => {
    if (pending) {
      wasPending.current = true;
      return;
    }
    if (!wasPending.current) return;
    wasPending.current = false;

    if (state?.error) {
      toast(state.error, "error");
    } else {
      toast(employee ? "Employee updated." : "Employee added.", "success");
      onDone();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  return (
    <form action={formAction} className="flex h-full flex-col">
      <FormBody>
      {initialLinkedUserId && <input type="hidden" name="linkedUserId" value={initialLinkedUserId} />}
      <FormSectionLabel>Personal information</FormSectionLabel>
      <div className="col-span-2">
        <Label>Full name</Label>
        <input name="name" required defaultValue={employee?.name ?? initialName} placeholder="e.g. Tharindu Silva" className={inputClass} />
      </div>
      <div>
        <Label>Employee #</Label>
        <input name="employeeNumber" required defaultValue={employee?.employeeNumber} placeholder="e.g. EMP-0007" className={inputClass} />
      </div>
      <div>
        <Label>NIC number</Label>
        <input name="nic" defaultValue={employee?.nic ?? undefined} placeholder="e.g. 200145612345" className={inputClass} />
      </div>
      <div className="col-span-2">
        <Label>Phone</Label>
        <input name="phone" defaultValue={employee?.phone ?? undefined} placeholder="07X XXX XXXX" className={inputClass} />
      </div>

      <FormSectionLabel>Employment details</FormSectionLabel>
      <div>
        <Label>Branch</Label>
        <select name="branchId" required className={inputClass} defaultValue={employee?.branchId ?? ""}>
          <option value="" disabled>
            Select branch
          </option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>
      <div className="col-span-2">
        <Label>Designation</Label>
        <input name="designation" defaultValue={employee?.designation ?? undefined} placeholder="e.g. Warehouse assistant" className={inputClass} />
      </div>
      <div className="col-span-3">
        <Label>Join date</Label>
        <input type="date" name="dateOfJoining" required defaultValue={employee?.dateOfJoining} className={inputClass} />
      </div>

      <FormSectionLabel>Salary &amp; banking</FormSectionLabel>
      <div>
        <Label>Basic salary (LKR)</Label>
        <input type="number" step="0.01" name="basicSalary" required defaultValue={employee?.basicSalary} placeholder="0.00" className={inputClass} />
      </div>
      <div>
        <Label>Allowances (LKR)</Label>
        <input type="number" step="0.01" name="fixedAllowances" defaultValue={employee?.fixedAllowances ?? 0} className={inputClass} />
      </div>
      <div>
        <Label>EPF member #</Label>
        <input name="epfMemberNumber" defaultValue={employee?.epfMemberNumber ?? undefined} className={inputClass} />
      </div>
      <div>
        <Label>ETF member #</Label>
        <input name="etfMemberNumber" defaultValue={employee?.etfMemberNumber ?? undefined} className={inputClass} />
      </div>
      <div>
        <Label>Bank name</Label>
        <input name="bankName" defaultValue={employee?.bankName ?? undefined} placeholder="e.g. Commercial Bank" className={inputClass} />
      </div>
      <div>
        <Label>Bank account #</Label>
        <input name="bankAccountNumber" defaultValue={employee?.bankAccountNumber ?? undefined} className={inputClass} />
      </div>
      </FormBody>
      <FormFooter>
        <Button type="submit" disabled={pending} className="gap-1.5">
          <PlusIcon className="h-4 w-4" />
          {pending ? "Saving..." : employee ? "Save changes" : "Save employee"}
        </Button>
      </FormFooter>
    </form>
  );
}
