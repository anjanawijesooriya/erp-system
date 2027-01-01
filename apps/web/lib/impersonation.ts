import { createHmac, randomUUID, timingSafeEqual } from "crypto";

/**
 * Long enough to cover the immediate signIn()-triggered redirect, short
 * enough to limit the damage if a token ever leaked (e.g. in a log) —
 * there's no server-side "used" tracking, so the TTL is the only replay
 * protection. This is a bearer credential for a single sign-in, not a
 * session itself.
 */
const TOKEN_TTL_MS = 60_000;

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is required to sign impersonation tokens");
  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("hex");
}

export interface ImpersonationPayload {
  adminId: string;
  adminEmail: string;
  tenantId: string;
  userId: string;
}

/**
 * Lets the NextAuth credentials provider (see auth.ts) sign in as a tenant
 * user on a platform admin's behalf, without the admin ever knowing or
 * entering that user's password. HMAC-signed, not encrypted — the payload
 * isn't secret, only tamper-proofing matters (same approach as
 * lib/admin-session.ts).
 */
export function createImpersonationToken(payload: ImpersonationPayload): string {
  const body = JSON.stringify({ ...payload, iat: Date.now(), jti: randomUUID() });
  const encoded = Buffer.from(body).toString("base64url");
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function verifyImpersonationToken(token: string): ImpersonationPayload | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;

  const expected = sign(encoded);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (Date.now() - payload.iat > TOKEN_TTL_MS) return null;
    return {
      adminId: payload.adminId,
      adminEmail: payload.adminEmail,
      tenantId: payload.tenantId,
      userId: payload.userId,
    };
  } catch {
    return null;
  }
}
