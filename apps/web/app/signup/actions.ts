"use server";

import { redirect } from "next/navigation";
import {
  EmailInUseError,
  InvalidOtpError,
  SignupNotVerifiedError,
  SlugTakenError,
  isSlugAvailable,
  onboardingInput,
  onboardTenant,
  startSignupInput,
  startSignupVerification,
  verifySignupOtp,
} from "@erp/core/tenants";

export interface StartSignupState {
  error?: string;
  verificationId?: string;
  ownerName?: string;
  ownerEmail?: string;
}

export async function startSignupAction(_prevState: StartSignupState | undefined, formData: FormData): Promise<StartSignupState> {
  const parsed = startSignupInput.safeParse({
    ownerName: formData.get("ownerName"),
    ownerEmail: formData.get("ownerEmail"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    const { verificationId } = await startSignupVerification(parsed.data);
    return { verificationId, ownerName: parsed.data.ownerName, ownerEmail: parsed.data.ownerEmail };
  } catch (err) {
    if (err instanceof EmailInUseError) return { error: err.message };
    return { error: err instanceof Error ? err.message : "Could not send verification code" };
  }
}

export interface VerifyOtpState {
  error?: string;
  verified?: boolean;
}

export async function verifyOtpAction(
  verificationId: string,
  _prevState: VerifyOtpState | undefined,
  formData: FormData,
): Promise<VerifyOtpState> {
  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6-digit code from your email" };

  try {
    await verifySignupOtp(verificationId, code);
    return { verified: true };
  } catch (err) {
    if (err instanceof InvalidOtpError) return { error: err.message };
    return { error: err instanceof Error ? err.message : "Verification failed" };
  }
}

export interface CompleteSignupState {
  error?: string;
}

export async function completeSignupAction(
  _prevState: CompleteSignupState | undefined,
  formData: FormData,
): Promise<CompleteSignupState> {
  const parsed = onboardingInput.safeParse({
    shopName: formData.get("shopName"),
    slug: formData.get("slug"),
    businessType: formData.get("businessType") || undefined,
    ownerPassword: formData.get("ownerPassword"),
    plan: formData.get("plan"),
    billingCycle: formData.get("billingCycle"),
    verificationId: formData.get("verificationId"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  try {
    await onboardTenant(parsed.data);
  } catch (err) {
    if (err instanceof SlugTakenError || err instanceof SignupNotVerifiedError) {
      return { error: err.message };
    }
    return { error: err instanceof Error ? err.message : "Signup failed" };
  }

  redirect(`/login?callbackUrl=/dashboard&shop=${parsed.data.slug}`);
}

export async function checkSlugAvailableAction(slug: string): Promise<boolean> {
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return false;
  return isSlugAvailable(slug);
}
