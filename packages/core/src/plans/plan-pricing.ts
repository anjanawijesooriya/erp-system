import type { PlanTier } from "./plan-tiers";

export interface PlanPricing {
  /** Recurring charge per month, billed until canceled. */
  monthlyPrice: number;
  /** One-time purchase price — the "lifetime" billing cycle. Access never expires, but see annualMaintenanceFee. */
  oneTimePrice: number;
  /** Charged yearly starting one year after a one-time purchase, to keep receiving support/updates (see LIFETIME_MAINTENANCE_GRACE_DAYS in subscriptions.ts). */
  annualMaintenanceFee: number;
  currency: string;
  /** Short marketing bullets shown on the plan-selection step, beyond the module list already in PLAN_TIERS. */
  highlights: string[];
}

/**
 * Pricing shown on the signup wizard's plan-selection step. These are list
 * prices only — actual billing still goes through the manual
 * platform-admin flow in subscriptions.ts (no live payment gateway wired up
 * yet; `payhereRecurringToken` on `subscriptions` is reserved for when one is).
 */
export const PLAN_PRICING: Record<PlanTier, PlanPricing> = {
  pos: {
    monthlyPrice: 2500,
    oneTimePrice: 35000,
    annualMaintenanceFee: 7000,
    currency: "LKR",
    highlights: ["1 branch", "Up to 3 staff logins", "Up to 200 products", "POS billing & daily sales reports"],
  },
  business: {
    monthlyPrice: 6500,
    oneTimePrice: 95000,
    annualMaintenanceFee: 19000,
    currency: "LKR",
    highlights: [
      "Everything in POS",
      "Up to 5 branches & 15 staff logins",
      "Purchasing, suppliers & stock transfers",
      "Up to 2,000 products",
    ],
  },
  erp: {
    monthlyPrice: 12500,
    oneTimePrice: 185000,
    annualMaintenanceFee: 37000,
    currency: "LKR",
    highlights: [
      "Everything in Business",
      "Unlimited branches, staff & products",
      "Full accounting, payroll & manufacturing",
      "E-commerce sync & accountant portal",
    ],
  },
};

/** How long a new signup can use any plan before payment is required. */
export const TRIAL_DAYS = 14;
