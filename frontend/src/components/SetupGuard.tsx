"use client";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * SetupGuard — Invisible Client-Side Setup Gate
 *
 * Hard Rule 2 enforcement on the frontend:
 * - If /me returns setup_required=true  → hard-redirect to /setup
 * - If /me returns setup_required=false → permanently cache nomo_setup_ok
 *   (7-day cookie + per-user localStorage + sessionStorage) so middleware, SSR,
 *   and all future navigations skip /setup forever for this completed tenant.
 * - Also syncs sticky user_role + username returned by /me.
 *
 * ✦ Zero UI output — purely invisible infrastructure.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  getAuthToken,
  getAuthUsername,
  setAuthSession,
  markSetupCompletedCache,
  isSetupCompletedInCache,
  clearAuthSession,
  deleteCookie,
} from "@/api/client";

const SESSION_CHECKED_KEY = "nomo_me_checked";
const SETUP_OK_COOKIE = "nomo_setup_ok";

/** Clear session setup flags (called on logout or account switch) */
export function clearSetupCache(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(SESSION_CHECKED_KEY);
  deleteCookie(SETUP_OK_COOKIE);
  deleteCookie("nomo_setup_user");
}

export function SetupGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const checking = useRef(false);

  useEffect(() => {
    if (!pathname) return;

    // Public / auth paths — never redirect these
    const isPublicPath =
      pathname === "/" ||
      pathname.startsWith("/login") ||
      pathname.startsWith("/signup") ||
      pathname.startsWith("/register") ||
      pathname.startsWith("/renew-license") ||
      pathname.startsWith("/reset-password") ||
      pathname.startsWith("/verify") ||
      pathname.startsWith("/api");

    if (isPublicPath) return;

    const activeUsername = getAuthUsername();

    // ── Fast-path: already confirmed setup is complete for this user ────────
    if (isSetupCompletedInCache(activeUsername)) {
      if (pathname === "/setup") {
        router.replace("/dashboard");
      }
      return;
    }

    // Already running a check — don't double-call
    if (checking.current) return;

    // ── Slow-path: verify once against /me ──────────────────────────────────
    const token = getAuthToken();
    if (!token) {
      if (pathname !== "/setup") {
        router.push("/login");
      }
      return;
    }

    checking.current = true;

    fetch("/api/v1/me", {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      signal: AbortSignal.timeout?.(4000) ?? undefined,
    })
      .then(async (res) => {
        if (res.status === 401) {
          clearAuthSession();
          router.push("/login");
          return;
        }
        if (res.status === 428 || res.status === 402) {
          clearSetupCache();
          if (pathname !== "/setup") {
            window.location.href = "/setup";
          }
          return;
        }
        if (!res.ok) return;

        const data = await res.json().catch(() => ({}));
        const resolvedUsername =
          data?.username ||
          (typeof data?.email === "string" && data.email.includes("@")
            ? data.email.split("@")[0]
            : null) ||
          activeUsername;

        // Stick verified server role
        if (resolvedUsername && data?.role) {
          setAuthSession(token, resolvedUsername, data.role, undefined, 7);
        }

        if (data?.setup_required) {
          clearSetupCache();
          if (pathname !== "/setup") {
            window.location.href = "/setup";
          }
        } else {
          // ✓ Setup is complete — cache permanently (cookie + localStorage + sessionStorage)
          markSetupCompletedCache(resolvedUsername, 7);
          if (pathname === "/setup") {
            router.replace("/dashboard");
          }
        }
      })
      .catch(() => {
        // Network error — don't block the page
      })
      .finally(() => {
        checking.current = false;
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return <>{children}</>;
}

export default SetupGuard;
