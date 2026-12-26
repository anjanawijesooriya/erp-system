"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useToast } from "@erp/ui/toast";
import { useActionToast } from "@/lib/use-action-toast";
import { PlusIcon } from "@/components/icons";
import { createCustomFieldAction, setCustomFieldActiveAction } from "./actions";
import { CUSTOM_FIELD_ENTITY_LABELS } from "@erp/core/custom-fields/constants";

interface FieldDef {
  id: string;
  entityType: string;
  fieldKey: string;
  label: string;
  fieldType: "text" | "number" | "date" | "select";
  options: unknown;
  required: boolean;
  isActive: boolean;
}

export function CustomFieldsForm({ definitionsByEntity }: { definitionsByEntity: Record<string, FieldDef[]> }) {
  const [state, formAction, pending] = useActionState(createCustomFieldAction, undefined);
  useActionToast(state, pending, "Custom field added.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  function toggleActive(f: FieldDef) {
    startTransition(async () => {
      await setCustomFieldActiveAction(f.id, !f.isActive, f.entityType);
      toast(f.isActive ? "Field disabled." : "Field enabled.", "success");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="p-5">
        <h3 className="mb-3 text-sm font-bold text-slate-900">Add a field</h3>
        <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="entityType">Applies to</Label>
            <Select id="entityType" name="entityType" required defaultValue="service_job">
              {Object.entries(CUSTOM_FIELD_ENTITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="label">Label</Label>
            <Input id="label" name="label" placeholder="e.g. Vehicle plate number" required />
          </div>
          <div>
            <Label htmlFor="fieldKey">Field key</Label>
            <Input id="fieldKey" name="fieldKey" placeholder="e.g. vehicle_plate" pattern="^[a-z][a-z0-9_]*$" required />
            <p className="mt-1 text-xs text-slate-400">Lowercase, no spaces — used internally, not shown to staff.</p>
          </div>
          <div>
            <Label htmlFor="fieldType">Type</Label>
            <Select id="fieldType" name="fieldType" required defaultValue="text">
              <option value="text">Text</option>
              <option value="number">Number</option>
              <option value="date">Date</option>
              <option value="select">Dropdown (select)</option>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="options">Dropdown options (only for "Dropdown")</Label>
            <Input id="options" name="options" placeholder="e.g. Petrol, Diesel, Electric" />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" name="required" className="h-4 w-4 rounded border-slate-300" />
            Required
          </label>
          <Button type="submit" disabled={pending} className="gap-1.5 sm:col-span-2 sm:w-fit">
            <PlusIcon className="h-4 w-4" />
            {pending ? "Adding..." : "Add field"}
          </Button>
        </form>
      </Card>

      {Object.entries(definitionsByEntity).map(([entityType, fields]) => (
        <Card key={entityType} className="overflow-hidden p-0">
          <div className="border-b border-slate-100 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">{CUSTOM_FIELD_ENTITY_LABELS[entityType as keyof typeof CUSTOM_FIELD_ENTITY_LABELS] ?? entityType}</h3>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Label</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Required</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {fields.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-5 text-center text-slate-400">No custom fields yet.</td>
                </tr>
              )}
              {fields.map((f) => (
                <tr key={f.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5 font-medium text-slate-900">{f.label}</td>
                  <td className="px-4 py-2.5 text-slate-600 capitalize">{f.fieldType}</td>
                  <td className="px-4 py-2.5 text-slate-600">{f.required ? "Yes" : "No"}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={f.isActive ? "accent" : "slate"}>{f.isActive ? "Active" : "Disabled"}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button type="button" onClick={() => toggleActive(f)} className="text-xs font-medium text-brand-700 hover:underline">
                      {f.isActive ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ))}
    </div>
  );
}
