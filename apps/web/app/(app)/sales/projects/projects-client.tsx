"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { createCostingProjectAction, setCostingProjectStatusAction } from "./actions";

interface Project {
  id: string;
  name: string;
  budget: string | null;
  status: "active" | "closed";
  customer: { name: string } | null;
  revenue: number;
  actualCost: number;
  margin: number;
  budgetRemaining: number | null;
}

export function ProjectsClient({
  projects,
  customers,
  canManage,
}: {
  projects: Project[];
  customers: { id: string; label: string }[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(createCostingProjectAction, undefined);
  useActionToast(state, pending, "Project created.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  function handleToggle(id: string, status: "active" | "closed") {
    startTransition(async () => {
      const result = await setCostingProjectStatusAction(id, status);
      toast(result.error ?? "Project updated.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Add a project</h3>
          <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="name">Project name</Label>
              <Input id="name" name="name" placeholder="e.g. ABC Tower - Fit-out" required />
            </div>
            <div>
              <Label htmlFor="customerId">Customer (optional)</Label>
              <Select id="customerId" name="customerId" defaultValue="">
                <option value="">Not assigned</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="budget">Budget (optional)</Label>
              <Input id="budget" name="budget" type="number" step="0.01" min="0" />
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-4 sm:w-fit">
              {pending ? "Saving..." : "Add project"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Project</th>
              <th className="px-4 py-2.5">Customer</th>
              <th className="px-4 py-2.5 text-right">Budget</th>
              <th className="px-4 py-2.5 text-right">Revenue</th>
              <th className="px-4 py-2.5 text-right">Actual cost</th>
              <th className="px-4 py-2.5 text-right">Margin</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {projects.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-slate-400">
                  No projects yet.
                </td>
              </tr>
            )}
            {projects.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-2.5">{p.name}</td>
                <td className="px-4 py-2.5">{p.customer?.name ?? "—"}</td>
                <td className="px-4 py-2.5 text-right">
                  {p.budget ? Number(p.budget).toFixed(2) : "—"}
                  {p.budgetRemaining !== null && (
                    <div className="text-xs text-slate-400">{p.budgetRemaining.toFixed(2)} left</div>
                  )}
                </td>
                <td className="px-4 py-2.5 text-right">{p.revenue.toFixed(2)}</td>
                <td className="px-4 py-2.5 text-right">{p.actualCost.toFixed(2)}</td>
                <td className={`px-4 py-2.5 text-right font-medium ${p.margin < 0 ? "text-red-600" : "text-slate-900"}`}>
                  {p.margin.toFixed(2)}
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={p.status === "active" ? "accent" : "slate"}>{p.status}</Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => handleToggle(p.id, p.status === "active" ? "closed" : "active")}
                      className="text-xs font-medium text-brand-700 hover:underline"
                    >
                      {p.status === "active" ? "Close" : "Reopen"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
