import { redirect } from "next/navigation";
import { auth } from "@/auth";

export interface SessionContext {
  tenantId: string;
  userId: string;
  email: string;
  /** Set when this session was started via a platform admin's "View as tenant" — see lib/impersonation.ts. */
  impersonatedByAdminId?: string;
  impersonatedByEmail?: string;
}

/** Server-side guard: redirects to /login if there's no valid tenant-scoped session. */
export async function requireSession(): Promise<SessionContext> {
  const session = await auth();
  const user = session?.user as
    | {
        tenantId?: string;
        id?: string;
        email?: string | null;
        impersonatedByAdminId?: string;
        impersonatedByEmail?: string;
      }
    | undefined;

  if (!session || !user?.tenantId || !user?.id) {
    redirect("/login");
  }

  return {
    tenantId: user.tenantId,
    userId: user.id,
    email: user.email ?? "",
    impersonatedByAdminId: user.impersonatedByAdminId,
    impersonatedByEmail: user.impersonatedByEmail,
  };
}
