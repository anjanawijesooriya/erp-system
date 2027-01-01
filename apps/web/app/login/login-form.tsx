"use client";

import { useActionState } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label } from "@erp/ui/input";
import { loginAction } from "./actions";

export function LoginForm({ callbackUrl, defaultShopSlug }: { callbackUrl: string; defaultShopSlug?: string }) {
  const [state, formAction, pending] = useActionState(loginAction, undefined);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <div>
        <Label htmlFor="shopSlug">Shop slug</Label>
        <Input
          id="shopSlug"
          name="shopSlug"
          type="text"
          required
          defaultValue={defaultShopSlug}
          placeholder="e.g. hardware-world"
          autoComplete="organization"
        />
        <p className="mt-1 text-xs text-slate-500">
          The short code in your shop&apos;s link, not its display name — ask your admin if you&apos;re not sure.
        </p>
      </div>
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@shop.com" />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
        </div>
        <Input id="password" name="password" type="password" required autoComplete="current-password" placeholder="••••••••" />
      </div>
      {state?.error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}
      <Button type="submit" disabled={pending} size="lg" className="w-full">
        {pending ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
