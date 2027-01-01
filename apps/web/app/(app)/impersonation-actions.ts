"use server";

import { signOut } from "@/auth";

/**
 * Ends the impersonated tenant session and sends the browser back to the
 * admin panel. The platform admin's `admin_session` cookie is a separate
 * auth system (see lib/admin-session.ts) and was never touched by
 * impersonation, so there's no re-login step here — it's still valid.
 */
export async function endImpersonationAction() {
  await signOut({ redirectTo: "/admin" });
}
