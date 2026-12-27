"use client";

import { useActionState } from "react";
import { Button } from "@erp/ui/button";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import Link from "next/link";
import { updateProfileAction } from "./actions";

export function ProfileForm({
  name,
  email,
  roles,
}: {
  name: string;
  email: string;
  roles: { roleName: string; branchName: string }[];
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, undefined);

  return (
    <div className="flex flex-col gap-4">
      <Card className="max-w-md p-5">
        <form action={formAction} className="flex flex-col gap-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500" htmlFor="name">
              Full name
            </label>
            <input
              id="name"
              name="name"
              defaultValue={name}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              value={email}
              disabled
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
            />
            <p className="mt-1 text-xs text-slate-400">Contact an administrator to change your sign-in email.</p>
          </div>

          {state?.error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
          {state?.success && <p className="rounded-lg border border-success-200 bg-success-50 px-3 py-2 text-sm text-success-700">Profile updated.</p>}

          <Button type="submit" disabled={pending} className="self-start">
            {pending ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </Card>

      <Card className="max-w-md p-5">
        <p className="mb-3 text-sm font-semibold text-slate-900">Roles</p>
        <div className="flex flex-wrap gap-2">
          {roles.length === 0 ? (
            <p className="text-sm text-slate-500">No roles assigned.</p>
          ) : (
            roles.map((r, i) => (
              <Badge key={i} tone="slate">
                {r.roleName} · {r.branchName}
              </Badge>
            ))
          )}
        </div>
        <Link href="/settings/password" className="mt-4 inline-block text-xs font-semibold text-brand-700 hover:underline">
          Change password →
        </Link>
      </Card>
    </div>
  );
}
