import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";

// Edge Runtime can't load Node built-ins (crypto, etc.), so middleware must
// never import from ./auth.ts — that file pulls in the Credentials provider,
// bcrypt, and lib/impersonation.ts's use of `crypto`. This builds its own
// auth() from the edge-safe config instead, just to read the session cookie.
const { auth } = NextAuth(authConfig);

// /admin and /accountant each have their own cookie-based auth (not
// NextAuth) — see lib/admin-session.ts and lib/accountant-session.ts; both
// pages do their own redirect-to-login, so they must bypass this
// NextAuth-only check entirely. /api/ecommerce is called by external
// storefronts with no tenant session at all, authenticated by apiKey/HMAC
// instead — see app/api/ecommerce/*. /api/cron is called by Netlify's
// scheduled functions (see netlify/functions/*-cron.mts) with no session
// either, authenticated by CRON_SECRET instead — see app/api/cron/*.
const PUBLIC_PATHS = ["/login", "/signup", "/api/auth", "/admin", "/accountant", "/api/ecommerce", "/api/cron"];

export default auth((req) => {
  const isPublic = req.nextUrl.pathname === "/" || PUBLIC_PATHS.some((path) => req.nextUrl.pathname.startsWith(path));
  if (!req.auth && !isPublic) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
