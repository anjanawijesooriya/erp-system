import { eq, sql } from "drizzle-orm";
import { db } from "@erp/db";
import { auditLogs, branches, products, subscriptions, tenants, users } from "@erp/db/schema";
import { getEffectiveStatus, type EffectiveStatus } from "../plans";

export interface TenantOverviewRow {
  id: string;
  name: string;
  slug: string;
  businessType: string | null;
  isActive: boolean;
  plan: string | null;
  subscriptionStatus: string | null;
  effectiveStatus: EffectiveStatus;
  billingCycle: string | null;
  amount: string | null;
  currency: string | null;
  currentPeriodEnd: Date | null;
  branchCount: number;
  userCount: number;
  productCount: number;
  signedUpAt: Date;
}

/** Cross-tenant — only for the super-admin panel, never exposed to a tenant session. */
export async function listTenantsWithUsage(): Promise<TenantOverviewRow[]> {
  const rows = await db
    .select({
      id: tenants.id,
      name: tenants.name,
      slug: tenants.slug,
      businessType: tenants.businessType,
      isActive: tenants.isActive,
      plan: subscriptions.plan,
      subscriptionStatus: subscriptions.status,
      billingCycle: subscriptions.billingCycle,
      amount: subscriptions.amount,
      currency: subscriptions.currency,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
      trialEndsAt: subscriptions.trialEndsAt,
      subscriptionCreatedAt: subscriptions.createdAt,
      branchCount: sql<number>`(select count(*) from ${branches} where ${branches.tenantId} = ${tenants.id})`,
      userCount: sql<number>`(select count(*) from ${users} where ${users.tenantId} = ${tenants.id})`,
      productCount: sql<number>`(select count(*) from ${products} where ${products.tenantId} = ${tenants.id})`,
      signedUpAt: tenants.createdAt,
    })
    .from(tenants)
    .leftJoin(subscriptions, eq(subscriptions.tenantId, tenants.id))
    .orderBy(tenants.name);

  return rows.map(({ subscriptionCreatedAt, trialEndsAt, ...row }) => ({
    ...row,
    effectiveStatus: row.subscriptionStatus
      ? getEffectiveStatus({
          status: row.subscriptionStatus as never,
          billingCycle: (row.billingCycle ?? "monthly") as never,
          currentPeriodEnd: row.currentPeriodEnd,
          trialEndsAt,
          createdAt: subscriptionCreatedAt ?? row.signedUpAt,
        })
      : "trialing",
  }));
}

/** A lightweight "I looked this tenant up" log — not a session, just an audit trail entry. */
export async function logAdminTenantAccess(adminId: string, adminEmail: string, tenantId: string) {
  await db.insert(auditLogs).values({
    tenantId,
    userId: null,
    action: "platform_admin.tenant.view",
    entityType: "tenant",
    entityId: tenantId,
    after: { adminId, adminEmail },
  });
}

/**
 * Real session impersonation: logged separately from `logAdminTenantAccess`
 * because this one *does* grant a live tenant session (see
 * apps/web/lib/impersonation.ts and the `impersonationToken` branch in
 * apps/web/auth.ts) — whoever reviews the audit log needs to be able to
 * tell "an admin looked at the tenant list" apart from "an admin was
 * signed in as one of this tenant's users and could act on their behalf".
 */
export async function logAdminImpersonationStart(
  adminId: string,
  adminEmail: string,
  tenantId: string,
  targetUserId: string,
) {
  await db.insert(auditLogs).values({
    tenantId,
    userId: targetUserId,
    action: "platform_admin.tenant.impersonate_start",
    entityType: "user",
    entityId: targetUserId,
    after: { adminId, adminEmail },
  });
}
