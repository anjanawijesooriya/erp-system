import { Resend } from "resend";

/**
 * Email delivery for the daily owner summary (replaces Notify.lk SMS as the
 * default channel — SMS costs per message, email is free at this volume).
 * Requires RESEND_API_KEY and RESEND_FROM env vars; without them, sending
 * logs and returns instead of throwing, so the daily-summary job degrades
 * to a no-op rather than crashing the worker.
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
