import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { branches, signupVerifications, tenants, userRoles, users } from "@erp/db/schema";
import { seedGlobalPermissions, seedSystemRolesForTenant } from "../rbac/seed-tenant-roles";
import { seedChartOfAccounts } from "../accounting/seed-chart-of-accounts";
import { createSubscription, type BillingCycle } from "../plans/subscriptions";
import type { PlanTier } from "../plans/plan-tiers";
import { applyBusinessTypePreset } from "../plans/tenant-features";
import { getVerifiedSignup } from "./signup-verification";

export const onboardingInput = z.object({
  shopName: z.string().min(1).max(200),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Shop slug can only contain lowercase letters, numbers and hyphens"),
  businessType: z
    .enum([
      "hardware",
      "pharmacy",
      "grocery",
      "textile",
      "wholesale",
      "restaurant",
      "electronics",
      "automotive",
      "salon",
      "construction",
      "bakery",
    ])
    .optional(),
  ownerPassword: z.string().min(8, "Password must be at least 8 characters"),
  plan: z.enum(["pos", "business", "erp"]),
  billingCycle: z.enum(["monthly", "lifetime"]),
  /** The id returned by startSignupVerification, once its OTP has been verified — proves ownerName/ownerEmail without trusting client-supplied values. */
  verificationId: z.string().uuid(),
});
export type OnboardingInput = z.infer<typeof onboardingInput>;

export class SlugTakenError extends Error {
  constructor(slug: string) {
    super(`Shop slug "${slug}" is already taken`);
    this.name = "SlugTakenError";
  }
}

export class SignupNotVerifiedError extends Error {
  constructor() {
    super("Please verify your email before continuing.");
    this.name = "SignupNotVerifiedError";
  }
}

/**
 * Self-service tenant signup (build-plan "Operational SaaS needs": signup
 * wizard — name/email, OTP, password, then plan selection). Creates the
 * tenant, a Head Office branch, a trialing subscription on the chosen
 * plan/billing cycle, the four system roles with permissions, the chart of
 * accounts for the chosen business type, and the owner's own login — all in
 * one transaction, so a failure partway through leaves nothing behind.
 */
export async function onboardTenant(input: OnboardingInput) {
  const verified = await getVerifiedSignup(input.verificationId);
  if (!verified) throw new SignupNotVerifiedError();

  const existing = await db.query.tenants.findFirst({ where: eq(tenants.slug, input.slug) });
  if (existing) throw new SlugTakenError(input.slug);

  await seedGlobalPermissions();
  const passwordHash = await bcrypt.hash(input.ownerPassword, 10);

  return db.transaction(async (tx) => {
    const [tenant] = await tx
      .insert(tenants)
      .values({ name: input.shopName, slug: input.slug, businessType: input.businessType })
      .returning();
    if (!tenant) throw new Error("Failed to create tenant");

    await tx.insert(branches).values({
      tenantId: tenant.id,
      name: "Head Office",
      code: "HO",
      isHeadOffice: true,
    });

    await createSubscription(tenant.id, input.plan as PlanTier, tx, input.billingCycle as BillingCycle);

    const roleIdByName = await seedSystemRolesForTenant(tenant.id, tx);
    const ownerRoleId = roleIdByName.Owner;
    if (!ownerRoleId) throw new Error("Failed to seed Owner role");

    const [owner] = await tx
      .insert(users)
      .values({
        tenantId: tenant.id,
        name: verified.ownerName,
        email: verified.ownerEmail,
        passwordHash,
      })
      .returning();
    if (!owner) throw new Error("Failed to create owner user");

    await tx.insert(userRoles).values({ userId: owner.id, roleId: ownerRoleId });

    await seedChartOfAccounts(tenant.id, input.businessType, tx);
    await applyBusinessTypePreset(tenant.id, input.businessType, tx);
    await tx.delete(signupVerifications).where(eq(signupVerifications.id, input.verificationId));

    return { tenant, owner };
  });
}
