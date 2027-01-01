import { Resend } from "resend";

/**
 * Shared transactional-email sender (signup OTPs today). Mirrors
 * apps/worker/src/email.ts's Resend wrapper so both apps send through the
 * same provider/config; kept here instead of imported from the worker app
 * since apps/web can't depend on apps/worker. Requires RESEND_API_KEY and
 * RESEND_FROM — without them, sending logs and returns rather than throwing.
 */
export interface SendEmailResult {
  sent: boolean;
  reason?: string;
}

export async function sendEmail(to: string, subject: string, html: string, text: string): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;

  if (!apiKey || !from) {
    console.warn(`[email] RESEND_API_KEY/RESEND_FROM not configured — skipping email to ${to}`);
    return { sent: false, reason: "not_configured" };
  }

  const resend = new Resend(apiKey);
  const result = await resend.emails.send({ from, to, subject, html, text });

  if (result.error) {
    console.error(`[email] send failed: ${result.error.message}`);
    return { sent: false, reason: result.error.message };
  }

  return { sent: true };
}
