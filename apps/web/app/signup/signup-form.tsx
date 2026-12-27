"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Button } from "@erp/ui/button";
import { Input, Label, Select } from "@erp/ui/input";
import { PLAN_TIERS, type PlanTier } from "@erp/core/plans/plan-tiers";
import { PLAN_PRICING } from "@erp/core/plans/plan-pricing";
import {
  checkSlugAvailableAction,
  completeSignupAction,
  startSignupAction,
  verifyOtpAction,
  type StartSignupState,
} from "./actions";

const STEPS = ["Your details", "Verify email", "Set up your shop", "Choose a plan"];

function Stepper({ current }: { current: number }) {
  return (
    <ol className="mb-5 flex items-center gap-2">
      {STEPS.map((label, i) => (
        <li key={label} className="flex flex-1 items-center gap-2">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
              i < current
                ? "bg-brand-700 text-white"
                : i === current
                  ? "border-2 border-brand-700 text-brand-700"
                  : "border border-slate-300 text-slate-400"
            }`}
          >
            {i < current ? "✓" : i + 1}
          </span>
          <span className={`hidden text-xs font-medium sm:block ${i <= current ? "text-slate-700" : "text-slate-400"}`}>{label}</span>
          {i < STEPS.length - 1 && <span className="h-px flex-1 bg-slate-200" />}
        </li>
      ))}
    </ol>
  );
}

function ErrorMessage({ error }: { error?: string }) {
  if (!error) return null;
  return <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;
}

export function SignupForm() {
  const [step, setStep] = useState(0);

  // Collected across steps, posted together in the final submit.
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [verificationId, setVerificationId] = useState("");
  const [shopName, setShopName] = useState("");
  const [slug, setSlug] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [password, setPassword] = useState("");
  const [plan, setPlan] = useState<PlanTier>("pos");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "lifetime">("monthly");

  const [startState, startFormAction, startPending] = useActionState<StartSignupState | undefined, FormData>(
    startSignupAction,
    undefined,
  );
  useEffect(() => {
    if (startState?.verificationId) {
      setVerificationId(startState.verificationId);
      setStep(1);
    }
  }, [startState]);

  const boundVerify = verifyOtpAction.bind(null, verificationId);
  const [verifyState, verifyFormAction, verifyPending] = useActionState(boundVerify, undefined);
  useEffect(() => {
    if (verifyState?.verified) setStep(2);
  }, [verifyState]);

  const [resendPending, startResend] = useTransition();
  const [resent, setResent] = useState(false);
  function resendCode() {
    const fd = new FormData();
    fd.set("ownerName", ownerName);
    fd.set("ownerEmail", ownerEmail);
    startResend(async () => {
      const result = await startSignupAction(undefined, fd);
      if (result.verificationId) {
        setVerificationId(result.verificationId);
        setResent(true);
      }
    });
  }

  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [slugError, setSlugError] = useState("");
  function handleDetailsNext(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!shopName.trim()) return;
    if (!/^[a-z0-9-]{2,60}$/.test(slug)) {
      setSlugError("Lowercase letters, numbers and hyphens only (2-60 characters).");
      return;
    }
    if (password.length < 8) return;
    setSlugStatus("checking");
    setSlugError("");
    startResend(async () => {
      const available = await checkSlugAvailableAction(slug);
      if (!available) {
        setSlugStatus("taken");
        setSlugError(`Shop slug "${slug}" is already taken.`);
        return;
      }
      setSlugStatus("available");
      setStep(3);
    });
  }

  const [completeState, completeFormAction, completePending] = useActionState(completeSignupAction, undefined);

  return (
    <div>
      <Stepper current={step} />

      {step === 0 && (
        <form
          action={startFormAction}
          className="space-y-5"
          onSubmit={(e) => {
            const fd = new FormData(e.currentTarget);
            setOwnerName(String(fd.get("ownerName") ?? ""));
            setOwnerEmail(String(fd.get("ownerEmail") ?? ""));
          }}
        >
          <div>
            <Label htmlFor="ownerName">Your name</Label>
            <Input id="ownerName" name="ownerName" required placeholder="Jane Perera" defaultValue={ownerName} />
          </div>
          <div>
            <Label htmlFor="ownerEmail">Your email</Label>
            <Input id="ownerEmail" name="ownerEmail" type="email" required placeholder="you@shop.com" defaultValue={ownerEmail} />
            <p className="mt-1 text-xs text-slate-400">We will send a 6-digit code to verify it is really you.</p>
          </div>
          <ErrorMessage error={startState?.error} />
          <Button type="submit" disabled={startPending} size="lg" className="w-full">
            {startPending ? "Sending code..." : "Send verification code"}
          </Button>
        </form>
      )}

      {step === 1 && (
        <form action={verifyFormAction} className="space-y-5">
          <p className="text-sm text-slate-500">
            Enter the 6-digit code we sent to <span className="font-medium text-slate-700">{ownerEmail}</span>.
          </p>
          <div>
            <Label htmlFor="code">Verification code</Label>
            <Input
              id="code"
              name="code"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              placeholder="123456"
              className="tracking-[0.5em]"
            />
          </div>
          <ErrorMessage error={verifyState?.error} />
          <Button type="submit" disabled={verifyPending} size="lg" className="w-full">
            {verifyPending ? "Verifying..." : "Verify code"}
          </Button>
          <button
            type="button"
            onClick={resendCode}
            disabled={resendPending}
            className="w-full text-center text-xs font-medium text-brand-700 hover:text-brand-800 disabled:opacity-50"
          >
            {resendPending ? "Resending..." : resent ? "Code resent — check your email" : "Didn't get it? Resend code"}
          </button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleDetailsNext} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="shopName">Shop name</Label>
              <Input
                id="shopName"
                required
                placeholder="Demo Hardware Shop"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="slug">Shop slug</Label>
              <Input
                id="slug"
                required
                pattern="[a-z0-9-]+"
                placeholder="my-shop"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value.toLowerCase());
                  setSlugStatus("idle");
                }}
              />
              <p className="mt-1 text-xs text-slate-400">Lowercase letters, numbers, hyphens — this is what you sign in with.</p>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="businessType">Business type</Label>
              <Select id="businessType" value={businessType} onChange={(e) => setBusinessType(e.target.value)}>
                <option value="">Other / general</option>
                <option value="hardware">Hardware</option>
                <option value="pharmacy">Pharmacy</option>
                <option value="grocery">Grocery / retail</option>
                <option value="textile">Textile / apparel</option>
                <option value="wholesale">Wholesale / distribution</option>
                <option value="restaurant">Restaurant / cafe</option>
                <option value="electronics">Electronics / mobile</option>
                <option value="automotive">Automotive / spare parts</option>
                <option value="salon">Salon / spa</option>
                <option value="construction">Construction / contracting</option>
                <option value="bakery">Bakery / confectionery</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="password">Set a password</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>
          <ErrorMessage error={slugError} />
          <Button type="submit" disabled={slugStatus === "checking"} size="lg" className="w-full">
            {slugStatus === "checking" ? "Checking availability..." : "Continue to plans"}
          </Button>
        </form>
      )}

      {step === 3 && (
        <form action={completeFormAction} className="space-y-4">
          <input type="hidden" name="verificationId" value={verificationId} />
          <input type="hidden" name="shopName" value={shopName} />
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="businessType" value={businessType} />
          <input type="hidden" name="ownerPassword" value={password} />
          <input type="hidden" name="plan" value={plan} />
          <input type="hidden" name="billingCycle" value={billingCycle} />

          <div className="flex items-center justify-center gap-1 rounded-lg bg-slate-100 p-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`flex-1 rounded-md px-3 py-1.5 transition-colors ${billingCycle === "monthly" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
            >
              Pay monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("lifetime")}
              className={`flex-1 rounded-md px-3 py-1.5 transition-colors ${billingCycle === "lifetime" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
            >
              Pay once
            </button>
          </div>
          {billingCycle === "lifetime" && (
            <p className="text-center text-[11px] text-slate-400">
              One-time purchase, support &amp; updates free for year 1 — annual maintenance fee applies after that.
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(Object.keys(PLAN_TIERS) as PlanTier[]).map((tier) => {
              const def = PLAN_TIERS[tier];
              const pricing = PLAN_PRICING[tier];
              const price = billingCycle === "monthly" ? pricing.monthlyPrice : pricing.oneTimePrice;
              const selected = plan === tier;
              return (
                <button
                  type="button"
                  key={tier}
                  onClick={() => setPlan(tier)}
                  className={`flex flex-col gap-2 rounded-xl border-2 p-3 text-left transition-colors ${
                    selected ? "border-brand-700 bg-brand-50/50" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900">{def.name}</p>
                    <p className="mt-0.5 text-lg font-bold text-slate-900">
                      {pricing.currency} {price.toLocaleString()}
                      <span className="text-[11px] font-normal text-slate-400">{billingCycle === "monthly" ? "/mo" : " once"}</span>
                    </p>
                    {billingCycle === "lifetime" && (
                      <p className="text-[10px] text-slate-400">
                        + {pricing.currency} {pricing.annualMaintenanceFee.toLocaleString()}/yr after year 1
                      </p>
                    )}
                  </div>
                  <ul className="flex flex-1 flex-col gap-1 text-[11px] leading-snug text-slate-600">
                    {pricing.highlights.slice(0, 3).map((h) => (
                      <li key={h} className="flex items-start gap-1.5">
                        <span className="mt-0.5 text-brand-600">✓</span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>

          <p className="text-center text-[11px] text-slate-400">
            14-day free trial on any plan — no charge until you confirm payment. After the trial, paid features lock until a
            plan is purchased.
          </p>

          <ErrorMessage error={completeState?.error} />
          <Button type="submit" disabled={completePending} size="lg" className="w-full">
            {completePending ? "Creating your shop..." : "Start my 14-day trial"}
          </Button>
        </form>
      )}
    </div>
  );
}
