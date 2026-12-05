"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import { Toaster } from "react-hot-toast";
import { SessionProvider, useSession, signIn } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import {
  setAuthSession,
  getAuthToken,
  clearAuthSession,
  markSetupCompletedCache,
  deleteCookie,
} from "@/api/client";
import { SetupGuard } from "@/components/SetupGuard";

const AUTH_EXEMPT_PREFIXES = ["/renew-license", "/reset-password", "/verify"];

function SessionSync() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const autoRestoringRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // ① Authenticated NextAuth session: stick token, username & role across all storage tiers (7-day TTL)
    if (status === "authenticated" && session) {
      const token = (session as any).access_token;
      const username = (session as any).username || session.user?.name;
      const role = (session?.user as any)?.role;
      const superUserId = (session as any).super_user_id;
      const setupCompleted = Boolean((session as any).setup_completed);

      if (token && username) {
        setAuthSession(token, username, role, superUserId, 7);
      }
      if (setupCompleted) {
        markSetupCompletedCache(username, 7);
      }

      // If authenticated user is currently on /login, /signup, or /, bounce seamlessly
      if (pathname === "/login" || pathname === "/signup" || pathname === "/register" || pathname === "/") {
        router.replace("/dashboard");
      }
      return;
    }

    // ② NextAuth unauthenticated: silently check 7-day localStorage/cookie cache instead of wiping it!
    if (status === "unauthenticated") {
      if (AUTH_EXEMPT_PREFIXES.some((p) => pathname?.startsWith(p))) return;

      // Respect explicit logout in current tab once, then reset marker when settled on /login
      if (sessionStorage.getItem("nomo_logged_out") === "1") {
        sessionStorage.removeItem("nomo_logged_out");
        return;
      }

      const cachedToken = getAuthToken();
      if (!cachedToken || autoRestoringRef.current) return;

      autoRestoringRef.current = true;
      fetch("/api/v1/me", {
        headers: { Authorization: `Bearer ${cachedToken}` },
        credentials: "include",
        signal: AbortSignal.timeout?.(4000) ?? undefined,
      })
        .then(async (res) => {
          if (res.status === 401) {
            clearAuthSession();
            return;
          }
          if (!res.ok) return;

          const meData = await res.json().catch(() => null);
          const resolvedUsername =
            meData?.username ||
            (typeof meData?.email === "string" && meData.email.includes("@")
              ? meData.email.split("@")[0]
              : null) ||
            localStorage.getItem("auth_username") ||
            "";
          const resolvedRole = meData?.role || localStorage.getItem("user_role") || undefined;

          if (resolvedUsername) {
            setAuthSession(cachedToken, resolvedUsername, resolvedRole, undefined, 7);
          }
          if (meData?.setup_required === false) {
            markSetupCompletedCache(resolvedUsername, 7);
          } else if (meData?.setup_required === true) {
            deleteCookie("nomo_setup_ok");
            sessionStorage.removeItem("nomo_me_checked");
          }

          // Silently restore httpOnly NextAuth session cookie using verified cached token
          const restoreRes = await signIn("credentials", {
            redirect: false,
            token: cachedToken,
          });

          if (!restoreRes?.error) {
            if (pathname === "/login" || pathname === "/signup" || pathname === "/register" || pathname === "/") {
              router.replace(meData?.setup_required ? "/setup" : "/dashboard");
            }
          }
        })
        .catch(() => {
          // Network offline — do not wipe valid cached 7-day token
        })
        .finally(() => {
          autoRestoringRef.current = false;
        });
    }
  }, [session, status, pathname, router]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>
      <SessionSync />
      <QueryClientProvider client={queryClient}>
        {/* Global Notifications Engine — Apple HIG Liquid Glass Material */}
        <Toaster
          position="top-right"
          toastOptions={{
            className: "glass-toast",
            duration: 3500,
            style: {
              background: "rgba(12, 16, 29, 0.94)",
              color: "#EEEEF0",
              backdropFilter: "blur(24px) saturate(190%)",
              WebkitBackdropFilter: "blur(24px) saturate(190%)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              borderRadius: "16px",
              padding: "12px 18px",
              fontSize: "13px",
              fontWeight: 600,
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
              letterSpacing: "-0.01em",
            },
            success: {
              iconTheme: {
                primary: "#10B981",
                secondary: "#0C101D",
              },
              style: {
                background: "rgba(12, 16, 29, 0.96)",
                border: "1px solid rgba(16, 185, 129, 0.35)",
                boxShadow: "0 20px 50px rgba(0,0,0,0.75), 0 0 25px rgba(16, 185, 129, 0.15), inset 0 1px 0 rgba(255,255,255,0.14)",
              },
            },
            error: {
              iconTheme: {
                primary: "#F43F5E",
                secondary: "#0C101D",
              },
              style: {
                background: "rgba(12, 16, 29, 0.96)",
                border: "1px solid rgba(244, 63, 94, 0.35)",
                boxShadow: "0 20px 50px rgba(0,0,0,0.75), 0 0 25px rgba(244, 63, 94, 0.15), inset 0 1px 0 rgba(255,255,255,0.14)",
              },
            },
            loading: {
              iconTheme: {
                primary: "#4F8EF7",
                secondary: "#0C101D",
              },
              style: {
                background: "rgba(12, 16, 29, 0.96)",
                border: "1px solid rgba(79, 142, 247, 0.35)",
                boxShadow: "0 20px 50px rgba(0,0,0,0.75), 0 0 25px rgba(79, 142, 247, 0.15), inset 0 1px 0 rgba(255,255,255,0.14)",
              },
            },
          }}
        />
        <SetupGuard>{children}</SetupGuard>
      </QueryClientProvider>
    </SessionProvider>
  );
}
