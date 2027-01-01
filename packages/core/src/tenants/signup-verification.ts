import bcrypt from "bcryptjs";
import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@erp/db";
import { signupVerifications, tenants } from "@erp/db/schema";
import { sendEmail } from "../notifications/email";

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_OTP_ATTEMPTS = 5;

export const startSignupInput = z.object({
  ownerName: z.string().min(1).max(200),
  ownerEmail: z.string().email(),
});
export type StartSignupInput = z.infer<typeof startSignupInput>;

export class EmailInUseError extends Error {
  constructor(email: string) {
    super(`An account already exists for ${email}`);
    this.name = "EmailInUseError";
  }
}

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/**
 * Step 1 of the signup wizard: records the owner's name/email and emails a
 * 6-digit code. Nothing in `users`/`tenants` is created yet — that only
 * happens once the OTP is verified, a password is set, and a plan is chosen
 * (see onboardTenant). Re-running this for the same email just issues a new
 * code, so a user who didn't receive the email (or let it expire) can retry.
 */
export async function startSignupVerification(input: StartSignupInput) {
  const existingUser = await db.query.users.findFirst({ where: (u, { eq }) => eq(u.email, input.ownerEmail) });
  if (existingUser) throw new EmailInUseError(input.ownerEmail);

  const otp = generateOtp();
  const otpHash = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  const [row] = await db
    .insert(signupVerifications)
    .values({ ownerName: input.ownerName, ownerEmail: input.ownerEmail, otpHash, expiresAt })
    .returning();
  if (!row) throw new Error("Failed to start signup verification");

  const emailResult = await sendEmail(
    input.ownerEmail,
    "Your Nexora ERP verification code",
    `<p>Hi ${escapeHtml(input.ownerName)},</p><p>Your verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px;">${otp}</p><p>This code expires in 10 minutes.</p>`,
    `Hi ${input.ownerName},\n\nYour verification code is: ${otp}\n\nThis code expires in 10 minutes.`,
  );
  // Print the code whenever the email didn't actually go out — whether
  // RESEND isn't configured or the send itself failed (bad domain, etc.) —
  // so signup stays testable in local dev either way.
  if (!emailResult.sent) {
    console.log(`[signup] email not delivered (${emailResult.reason ?? "unknown reason"}) — OTP for ${input.ownerEmail} is ${otp}`);
  }

  return { verificationId: row.id };
}

function escapeHtml(s: string): string {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export class InvalidOtpError extends Error {
  constructor(message = "Incorrect or expired code") {
    super(message);
    this.name = "InvalidOtpError";
  }
}

/** Step 2: checks the code against the hash, expiry, and a 5-attempt cap. */
export async function verifySignupOtp(verificationId: string, code: string) {
  const row = await db.query.signupVerifications.findFirst({ where: eq(signupVerifications.id, verificationId) });
  if (!row || row.expiresAt < new Date()) throw new InvalidOtpError();
  if (row.attempts >= MAX_OTP_ATTEMPTS) throw new InvalidOtpError("Too many attempts — request a new code");

  const ok = await bcrypt.compare(code, row.otpHash);
  if (!ok) {
    await db
      .update(signupVerifications)
      .set({ attempts: row.attempts + 1 })
      .where(eq(signupVerifications.id, verificationId));
    throw new InvalidOtpError();
  }

  await db.update(signupVerifications).set({ verifiedAt: new Date() }).where(eq(signupVerifications.id, verificationId));
  return { ownerName: row.ownerName, ownerEmail: row.ownerEmail };
}

/** Looks up a verification that's been confirmed (verifiedAt set) and hasn't expired — used right before provisioning the tenant, so a stale/forged id can't skip the OTP step. */
export async function getVerifiedSignup(verificationId: string) {
  const row = await db.query.signupVerifications.findFirst({
    where: and(eq(signupVerifications.id, verificationId), gt(signupVerifications.expiresAt, new Date())),
  });
  if (!row || !row.verifiedAt) return null;
  return { ownerName: row.ownerName, ownerEmail: row.ownerEmail };
}

export async function isSlugAvailable(slug: string) {
  const existing = await db.query.tenants.findFirst({ where: eq(tenants.slug, slug) });
  return !existing;
}
