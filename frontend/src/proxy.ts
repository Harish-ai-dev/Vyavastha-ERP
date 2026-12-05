/**
 * Next.js Edge Proxy — Vyavastha ERP
 *
 * Runs at the edge BEFORE any page renders. Handles:
 * 1. IP forwarding / 127.0.0.1 → localhost correction
 * 2. Direct / → /dashboard or /login routing without extra hops
 * 3. Authenticated + setup done → permanently skip /setup (bounce to /dashboard)
 * 4. Authenticated → skip /login and /signup (bounce to /dashboard)
 *
 * Cookie-only checks — zero DB calls, zero UI output.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

// ── Route classification ───────────────────────────────────────────────────

const PUBLIC_ROUTES = ["/login", "/signup", "/register", "/reset-password", "/renew-license"];
const SETUP_ONLY_ROUTES = ["/setup"];
const BYPASS_PREFIXES = ["/api/auth", "/_next", "/favicon", "/icon", "/manifest"];

function isPublic(p: string) { return PUBLIC_ROUTES.some((r) => p === r || p.startsWith(r + "/")); }
function isBypass(p: string) { return BYPASS_PREFIXES.some((b) => p.startsWith(b)); }
function isSetupRoute(p: string) { return SETUP_ONLY_ROUTES.some((r) => p === r || p.startsWith(r + "/")); }

export async function proxy(request: NextRequest) {
  const { pathname, hostname } = request.nextUrl;

  // ① IP forwarding header
  const clientIp =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "127.0.0.1";

  // ② 127.0.0.1 → localhost redirect (prevents NextAuth mismatch)
  if (hostname === "127.0.0.1") {
    const url = request.nextUrl.clone();
    url.hostname = "localhost";
    return NextResponse.redirect(url);
  }

  // ③ Static/API assets — pass through immediately
  if (isBypass(pathname)) {
    const res = NextResponse.next();
    res.headers.set("x-client-ip", clientIp);
    return res;
  }

  // ④ Read NextAuth JWT OR 7-day cached access_token cookie (edge-safe, zero DB)
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: process.env.NEXTAUTH_URL?.startsWith("https://")
      ? "__Secure-vyavastha.session-token"
      : "vyavastha.session-token",
  });

  const hasCachedAccessCookie = Boolean(request.cookies.get("access_token")?.value);
  const isAuthenticated = !!token;
  const activeUsername = String(
    (token as any)?.username || token?.name || request.cookies.get("auth_username")?.value || ""
  )
    .trim()
    .toLowerCase();

  const setupUser = (request.cookies.get("nomo_setup_user")?.value || "").trim().toLowerCase();
  const setupOk =
    Boolean((token as any)?.setup_completed) ||
    (request.cookies.get("nomo_setup_ok")?.value === "1" &&
      (!setupUser || !activeUsername || setupUser === activeUsername));

  // ── Case 0: Root path "/" ───────────────────────────────────────────────
  if (pathname === "/") {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    if (hasCachedAccessCookie) {
      // Allow client SessionSync on /login to invisibly restore session from 7-day cache
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // ── Case A: Not authenticated ───────────────────────────────────────────
  if (!isAuthenticated) {
    if (isPublic(pathname) || isSetupRoute(pathname) || pathname.startsWith("/verify")) {
      const res = NextResponse.next();
      res.headers.set("x-client-ip", clientIp);
      return res;
    }
    if (pathname.startsWith("/api")) {
      const res = NextResponse.next();
      res.headers.set("x-client-ip", clientIp);
      return res;
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // ── Case B: Authenticated — bounce away from auth pages ─────────────────
  if (isAuthenticated && isPublic(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // ── Case C: Authenticated + setup done → prevent re-entry into /setup ───
  if (isAuthenticated && isSetupRoute(pathname) && setupOk) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // ── Case D: Explicit setup=0 cookie → redirect to /setup ────────────────
  if (isAuthenticated && !setupOk && !isSetupRoute(pathname) && !pathname.startsWith("/api")) {
    const setupCookieExists = request.cookies.has("nomo_setup_ok");
    if (setupCookieExists) {
      return NextResponse.redirect(new URL("/setup", request.url));
    }
  }

  const res = NextResponse.next();
  res.headers.set("x-client-ip", clientIp);
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon-|manifest.json).*)"],
};
