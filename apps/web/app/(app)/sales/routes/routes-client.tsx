"use client";

import { useActionState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label } from "@erp/ui/input";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import { useActionToast } from "@/lib/use-action-toast";
import { useToast } from "@erp/ui/toast";
import { createDeliveryRouteAction, setDeliveryRouteActiveAction } from "./actions";

interface Route {
  id: string;
  name: string;
  driverName: string | null;
  area: string | null;
  active: boolean;
}

export function RoutesClient({ routes, canManage }: { routes: Route[]; canManage: boolean }) {
  const [state, formAction, pending] = useActionState(createDeliveryRouteAction, undefined);
  useActionToast(state, pending, "Route created.");
  const toast = useToast();
  const [, startTransition] = useTransition();

  function handleToggle(id: string, active: boolean) {
    startTransition(async () => {
      const result = await setDeliveryRouteActiveAction(id, active);
      toast(result.error ?? "Route updated.", result.error ? "error" : "success");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {canManage && (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Add a delivery route</h3>
          <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="name">Route name</Label>
              <Input id="name" name="name" placeholder="e.g. North Zone" required />
            </div>
            <div>
              <Label htmlFor="driverName">Driver (optional)</Label>
              <Input id="driverName" name="driverName" />
            </div>
            <div>
              <Label htmlFor="area">Area (optional)</Label>
              <Input id="area" name="area" />
            </div>
            <Button type="submit" disabled={pending} className="sm:col-span-3 sm:w-fit">
              {pending ? "Saving..." : "Add route"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Route</th>
              <th className="px-4 py-2.5">Driver</th>
              <th className="px-4 py-2.5">Area</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {routes.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  No delivery routes yet.
                </td>
              </tr>
            )}
            {routes.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5">{r.name}</td>
                <td className="px-4 py-2.5">{r.driverName ?? "—"}</td>
                <td className="px-4 py-2.5">{r.area ?? "—"}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={r.active ? "accent" : "slate"}>{r.active ? "active" : "inactive"}</Badge>
                </td>
                <td className="px-4 py-2.5 text-right">
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => handleToggle(r.id, !r.active)}
                      className="text-xs font-medium text-brand-700 hover:underline"
                    >
                      {r.active ? "Deactivate" : "Activate"}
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
