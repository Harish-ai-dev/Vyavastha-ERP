/**
 * ─────────────────────────────────────────────────────────────────────────────
 * useCurrentUser — Universal User State Hook
 *
 * Single source of truth across the entire app for:
 * - Current user's role (sticky across tabs/reloads & normalized), username, ID
 * - Setup completion state (from cache, never re-fetches if already known)
 * - Role-based permission helpers (can(), isOwner, isAdmin, isSuperUser, atLeast())
 * - 7-day persistent session rehydration from localStorage/cookie on tab open
 *
 * Zero UI output — invisible infrastructure hook.
 * ─────────────────────────────────────────────────────────────────────────────
 */

"use client";

import { useSession } from "next-auth/react";
import { useMemo } from "react";
import {
  getAuthRole,
  getAuthToken,
  getAuthUsername,
  isSetupCompletedInCache,
  logoutUser,
  normalizeRole,
} from "@/api/client";

// ── Role hierarchy (higher index = more privilege) ────────────────────────────
const ROLE_ORDER: Record<string, number> = {
  guest: 0,
  viewer: 1,
  staff: 2,
  account: 3,
  accountant: 3,
  manager: 4,
  admin: 5,
  super_user: 6,
  owner: 7,
};

const ROLE_LABELS: Record<string, string> = {
  owner: "Owner",
  super_user: "Root Administrator",
  admin: "Administrator",
  manager: "Manager",
  accountant: "Accountant",
  account: "Accountant",
  staff: "Staff",
  viewer: "Viewer",
  guest: "Guest",
};

export interface CurrentUser {
  /** Whether a valid session exists */
  isAuthenticated: boolean;
  /** Whether session is still loading */
  isLoading: boolean;

  // ── Identity ──────────────────────────────────────────────────────────────
  userId: string | null;
  username: string | null;
  fullName: string | null;
  email: string | null;
  role: string;
  roleLabel: string;
  superUserId: string | null;

  // ── Token ─────────────────────────────────────────────────────────────────
  accessToken: string | null;

  // ── Setup state ───────────────────────────────────────────────────────────
  /** true once setup is confirmed done (cached invisibly, never re-fetched) */
  isSetupComplete: boolean;

  // ── Permission helpers ────────────────────────────────────────────────────
  isOwner: boolean;
  isAdmin: boolean;
  isSuperUser: boolean;
  /** Returns true if user's role >= the minimum required role */
  atLeast: (minRole: string) => boolean;
  /** Returns true if user has the given permission string in their claims */
  can: (permission: string) => boolean;
  /** Clears all 7-day caches + cookies and signs out cleanly */
  logout: (callbackUrl?: string) => Promise<void>;
}

export function useCurrentUser(): CurrentUser {
  const { data: session, status } = useSession();

  const isLoading = status === "loading";

  // Pull identity from NextAuth session (primary) or 7-day localStorage/cookie cache
  const accessToken = useMemo(() => {
    if (typeof window === "undefined") return (session as any)?.access_token || null;
    return (session as any)?.access_token || getAuthToken();
  }, [session]);

  const username = useMemo(() => {
    if (typeof window === "undefined") return (session as any)?.username || session?.user?.name || null;
    return (
      (session as any)?.username ||
      session?.user?.name ||
      getAuthUsername()
    );
  }, [session]);

  const userId = useMemo(() => {
    return (session?.user as any)?.id || null;
  }, [session]);

  const fullName = useMemo(() => {
    return session?.user?.name || username;
  }, [session, username]);

  const email = useMemo(() => {
    return (session?.user as any)?.email || null;
  }, [session]);

  // Sticky normalized role across session, sessionStorage, localStorage, cookie, and JWT
  const role = useMemo((): string => {
    const sessionRole = normalizeRole((session?.user as any)?.role);
    if (sessionRole) return sessionRole;
    if (typeof window !== "undefined") {
      const cachedRole = getAuthRole();
      if (cachedRole) return cachedRole;
    }
    return accessToken ? "viewer" : "guest";
  }, [session, accessToken]);

  const superUserId = useMemo(() => {
    const sid = (session as any)?.super_user_id;
    if (sid !== undefined && sid !== null && sid !== "") return String(sid);
    if (typeof window !== "undefined") {
      return (
        sessionStorage.getItem("super_user_id") ||
        localStorage.getItem("super_user_id")
      );
    }
    return null;
  }, [session]);

  const isAuthenticated = !!accessToken;
  const isSetupComplete = isAuthenticated && isSetupCompletedInCache(username);

  // Security default: unknown authenticated role resolves to viewer (1), never owner (7)
  const roleLevel = ROLE_ORDER[role] ?? (isAuthenticated ? 1 : 0);

  const atLeast = (minRole: string): boolean => {
    const normalizedMin = normalizeRole(minRole, "viewer");
    const minLevel = ROLE_ORDER[normalizedMin] ?? 1;
    return roleLevel >= minLevel;
  };

  const can = (permission: string): boolean => {
    if (role === "owner" || role === "admin" || role === "super_user") return true;
    try {
      if (typeof window !== "undefined") {
        const nomoRaw = localStorage.getItem("nomo_session");
        if (nomoRaw) {
          const nomoSession = JSON.parse(nomoRaw);
          const perms: string[] = nomoSession?.claims?.app_metadata?.permissions || [];
          return perms.includes(permission);
        }
      }
    } catch {
      // non-fatal
    }
    return false;
  };

  return {
    isAuthenticated,
    isLoading,
    userId,
    username,
    fullName,
    email,
    role,
    roleLabel: ROLE_LABELS[role] || role.toUpperCase(),
    superUserId,
    accessToken,
    isSetupComplete,
    isOwner: role === "owner",
    isAdmin: role === "admin" || role === "super_user" || role === "owner",
    isSuperUser: role === "super_user" || role === "owner",
    atLeast,
    can,
    logout: logoutUser,
  };
}
