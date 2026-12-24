import type { NextAuthConfig } from "next-auth";

interface AuthorizedUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  tenantId: string;
  impersonatedByAdminId?: string;
  impersonatedByEmail?: string;
}

/**
 * Edge-safe half of the NextAuth config — no providers, no bcrypt, no
 * Node built-ins (see lib/impersonation.ts's use of `crypto`). This is the
 * only part middleware.ts may import, since Next.js runs middleware in the
 * Edge Runtime; the full config (providers included) lives in auth.ts and
 * is used only by the Node-runtime API route handlers and server components.
 */
export const authConfig = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) {
        const authorized = user as AuthorizedUser;
        token.tenantId = authorized.tenantId;
        // Reset on every sign-in (not just when present) so a normal login
        // after an impersonated one doesn't inherit a stale flag from the
        // previous token.
        token.impersonatedByAdminId = authorized.impersonatedByAdminId;
        token.impersonatedByEmail = authorized.impersonatedByEmail;
      }
      return token;
    },
    session: async ({ session, token }) => {
      if (session.user) {
        const sessionUser = session.user as typeof session.user & {
          tenantId?: string;
          id?: string;
          impersonatedByAdminId?: string;
          impersonatedByEmail?: string;
        };
        sessionUser.tenantId = token.tenantId as string | undefined;
        sessionUser.id = token.sub ?? "";
        sessionUser.impersonatedByAdminId = token.impersonatedByAdminId as string | undefined;
        sessionUser.impersonatedByEmail = token.impersonatedByEmail as string | undefined;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
