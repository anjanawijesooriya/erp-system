/**
 * Minimal Notify.lk SMS client (https://www.notify.lk) for the daily owner
 * summary. Mirrors apps/worker/src/notifylk.ts so both apps send through the
 * same provider/config; kept here instead of imported from the worker app
 * since apps/web can't depend on apps/worker. Requires NOTIFYLK_USER_ID and
 * NOTIFYLK_API_KEY — without them, sending logs and returns rather than
 * throwing.
 */
export interface SendSmsResult {
  sent: boolean;
  reason?: string;
}

export async function sendSms(phone: string, message: string): Promise<SendSmsResult> {
  const userId = process.env.NOTIFYLK_USER_ID;
  const apiKey = process.env.NOTIFYLK_API_KEY;
  const senderId = process.env.NOTIFYLK_SENDER_ID ?? "NotifyDEMO";

  if (!userId || !apiKey) {
    console.warn(`[notifylk] NOTIFYLK_USER_ID/NOTIFYLK_API_KEY not configured — skipping SMS to ${phone}`);
    return { sent: false, reason: "not_configured" };
  }

  const url = new URL("https://app.notify.lk/api/v1/send");
  url.searchParams.set("user_id", userId);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("sender_id", senderId);
  url.searchParams.set("to", phone);
  url.searchParams.set("message", message);

  const response = await fetch(url.toString(), { method: "POST" });
  if (!response.ok) {
    const body = await response.text();
    console.error(`[notifylk] send failed (${response.status}): ${body}`);
    return { sent: false, reason: `http_${response.status}` };
  }

  return { sent: true };
}
