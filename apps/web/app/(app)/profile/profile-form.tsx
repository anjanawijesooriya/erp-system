"use client";

import { useActionState } from "react";
import { Button } from "@erp/ui/button";
import { Card } from "@erp/ui/card";
import { Badge } from "@erp/ui/badge";
import Link from "next/link";
import { updateProfileAction } from "./actions";
import { AvatarUploader } from "./avatar-uploader";

interface LoginEvent {
  id: string;
  method: string;
  createdAt: string;
}

function labelClass() {
  return "mb-1.5 block text-xs font-medium text-slate-500";
}
function inputClass() {
  return "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";
}

export function ProfileForm({
  name,
  email,
  phone,
  image,
  addressStreet,
  addressCity,
  addressDistrict,
  addressProvince,
  addressCountry,
  roles,
  loginEvents,
}: {
  name: string;
  email: string;
  phone: string;
  image: string;
  addressStreet: string;
  addressCity: string;
  addressDistrict: string;
  addressProvince: string;
  addressCountry: string;
  roles: { roleName: string; branchName: string }[];
  loginEvents: LoginEvent[];
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, undefined);
  const lastLogin = loginEvents[0];

  return (
    <div className="flex flex-col gap-4">
      <Card className="max-w-md p-5">
        <AvatarUploader name={name} image={image} />
      </Card>

      <Card className="max-w-md p-5">
        <form action={formAction} className="flex flex-col gap-3.5">
          <div>
            <label className={labelClass()} htmlFor="name">
              Full name
            </label>
            <input id="name" name="name" defaultValue={name} required className={inputClass()} />
          </div>
          <div>
            <label className={labelClass()} htmlFor="email">
              Email
            </label>
            <input id="email" value={email} disabled className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500" />
            <p className="mt-1 text-xs text-slate-400">Contact an administrator to change your sign-in email.</p>
          </div>
          <div>
            <label className={labelClass()} htmlFor="phone">
              Phone
            </label>
            <input id="phone" name="phone" defaultValue={phone} placeholder="e.g. 071 234 5678" className={inputClass()} />
          </div>

          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 text-xs font-semibold text-slate-700">Address</p>
            <div className="flex flex-col gap-2.5">
              <div>
                <label className={labelClass()} htmlFor="addressStreet">
                  Street address
                </label>
                <input id="addressStreet" name="addressStreet" defaultValue={addressStreet} className={inputClass()} />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className={labelClass()} htmlFor="addressCity">
                    City
                  </label>
                  <input id="addressCity" name="addressCity" defaultValue={addressCity} className={inputClass()} />
                </div>
                <div>
                  <label className={labelClass()} htmlFor="addressDistrict">
                    District
                  </label>
                  <input id="addressDistrict" name="addressDistrict" defaultValue={addressDistrict} className={inputClass()} />
                </div>
                <div>
                  <label className={labelClass()} htmlFor="addressProvince">
                    Province / State
                  </label>
                  <input id="addressProvince" name="addressProvince" defaultValue={addressProvince} className={inputClass()} />
                </div>
                <div>
                  <label className={labelClass()} htmlFor="addressCountry">
                    Country
                  </label>
                  <input id="addressCountry" name="addressCountry" defaultValue={addressCountry} className={inputClass()} />
                </div>
              </div>
            </div>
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

      <Card className="max-w-md p-5">
        <p className="mb-1 text-sm font-semibold text-slate-900">Sign-in &amp; security</p>
        <p className="mb-3 text-xs text-slate-500">
          {lastLogin ? `Last sign-in: ${new Date(lastLogin.createdAt).toLocaleString()}` : "No sign-in activity recorded yet."}
        </p>
        {loginEvents.length > 0 && (
          <div className="flex flex-col divide-y divide-slate-100 border-t border-slate-100">
            {loginEvents.map((e) => (
              <div key={e.id} className="flex items-center justify-between py-2 text-xs">
                <span className="text-slate-600">{e.method === "impersonation" ? "Support access" : "Sign-in"}</span>
                <span className="text-slate-400">{new Date(e.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
