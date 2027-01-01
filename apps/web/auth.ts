import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { db } from "@erp/db";
import { tenants, users } from "@erp/db/schema";
import { recordLoginEvent } from "@erp/core/tenants";
import { verifyImpersonationToken } from "@/lib/impersonation";
import { authConfig } from "./auth.config";

interface AuthorizedUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  tenantId: string;
  impersonatedByAdminId?: string;
  impersonatedByEmail?: string;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        shopSlug: {},
        email: {},
        password: {},
        impersonationToken: {},
      },
      authorize: async (credentials): Promise<AuthorizedUser | null> => {
        // Platform-admin "view as tenant" — see apps/web/lib/impersonation.ts
        // and the admin action that mints this token. Bypasses the
        // password check entirely: the admin never knows or enters the
        // tenant user's password, the signed token stands in for it.
        const impersonationToken = credentials?.impersonationToken as string | undefined;
        if (impersonationToken) {
          const payload = verifyImpersonationToken(impersonationToken);
          if (!payload) return null;

          const tenant = await db.query.tenants.findFirst({
            where: and(eq(tenants.id, payload.tenantId), eq(tenants.isActive, true)),
          });
          if (!tenant) return null;

          const user = await db.query.users.findFirst({
            where: and(eq(users.id, payload.userId), eq(users.tenantId, payload.tenantId)),
          });
          if (!user || !user.isActive) return null;

          await recordLoginEvent(payload.tenantId, user.id, "impersonation");

          return {
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
            tenantId: user.tenantId,
            impersonatedByAdminId: payload.adminId,
            impersonatedByEmail: payload.adminEmail,
          };
        }

        const shopSlug = credentials?.shopSlug as string | undefined;
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!shopSlug || !email || !password) return null;

        // Single-domain SaaS: the tenant is resolved from a shop slug entered at
        // login, not from a per-tenant subdomain. Email is only unique *within*
        // a tenant (see users_tenant_email_idx), so the slug must be resolved first.
        const tenant = await db.query.tenants.findFirst({
          where: and(eq(tenants.slug, shopSlug), eq(tenants.isActive, true)),
        });
        if (!tenant) return null;

        const user = await db.query.users.findFirst({
          where: and(eq(users.tenantId, tenant.id), eq(users.email, email)),
        });
        if (!user || !user.passwordHash || !user.isActive) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        await recordLoginEvent(tenant.id, user.id, "credentials");

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          tenantId: user.tenantId,
        };
      },
    }),
  ],
});
