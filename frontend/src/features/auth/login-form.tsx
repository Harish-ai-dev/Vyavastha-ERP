"use client";

import { useState, useRef } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, LoginFormData } from "./schemas";
import { Eye, EyeOff, Loader2, AlertCircle, KeyRound } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { api, getAuthToken, markSetupCompletedCache } from "@/api/client";
import { NomoClientManager } from "@/lib/nomo-client";

export function LoginForm({
  onSwitchMode,
  _hideHeadline,
}: {
  onSwitchMode?: () => void;
  _hideHeadline?: boolean;
}) {
  const router = useRouter();
  const [loginError, setLoginError] = useState("");
  const [errorUsername, setErrorUsername] = useState("");
  const [showRenewHint, setShowRenewHint] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const submitLockRef = useRef(false);

  const {
    register: loginReg,
    handleSubmit: handleLoginSubmit,
    formState: { errors: loginErr },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      user_id: "",
      password: "",
    },
  });

  const showErrorMessage = (msg: string, renew = false, username = "") => {
    setLoginError(msg);
    setShowRenewHint(renew);
    setErrorUsername(username);
    toast.error(msg, {
      position: "top-center",
      duration: 5000,
      id: "auth-login-error",
    });
  };

  const onLogin = async (data: LoginFormData) => {
    if (submitLockRef.current || loginLoading) return;
    submitLockRef.current = true;
    setLoginError("");
    setShowRenewHint(false);
    setLoginLoading(true);
    const cleanUsername = data.user_id.trim();

    try {
      let loginData: Record<string, unknown> | null = null;
      try {
        loginData = (await api.login(cleanUsername, data.password, undefined, true)) as Record<string, unknown>;
      } catch (apiErr: unknown) {
        const msg = apiErr instanceof Error ? apiErr.message : String(apiErr || "");
        const lower = msg.toLowerCase();
        if (lower.includes("key_expired") || lower.includes("activation key expired")) {
          router.push(`/renew-license?username=${encodeURIComponent(cleanUsername)}`);
          return;
        }
        if (
          apiErr instanceof TypeError &&
          (lower.includes("fetch") || lower.includes("network") || lower.includes("failed"))
        ) {
          showErrorMessage(
            "Unable to reach the authentication gateway. Verify the server is running and try again."
          );
        } else {
          const cleanMsg = msg.replace(/^\[\/[^\]]+\]\s*/, "") || "Incorrect username or password";
          showErrorMessage(cleanMsg, lower.includes("expired") || lower.includes("license"), cleanUsername);
        }
        return;
      }

      const res = await signIn("credentials", {
        redirect: false,
        ...(loginData?.access_token
          ? { token: loginData.access_token }
          : { username: cleanUsername, password: data.password }),
      });

      if (res?.error) {
        if (res.error === "Activation key expired" || res.error === "KEY_EXPIRED") {
          router.push(`/renew-license?username=${encodeURIComponent(cleanUsername)}`);
          return;
        } else if (res.error === "2FA Required") {
          showErrorMessage("Two-factor authentication is required for this account.");
        } else {
          showErrorMessage(res.error || "Incorrect username or password");
        }
        return;
      }

      try {
        const nomo = NomoClientManager.getInstance();
        nomo.computeClientSeal();

        if (loginData?.setup_required === true) {
          router.push("/setup");
          router.refresh();
          return;
        }
        if (loginData?.setup_required === false) {
          markSetupCompletedCache(String(loginData?.username || cleanUsername), 7);
          router.push("/dashboard");
          router.refresh();
          return;
        }

        const token = getAuthToken() || loginData?.access_token;
        const meRes = await fetch("/api/v1/me", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: "include",
        });
        if (meRes.status === 428) {
          router.push("/setup");
          router.refresh();
          return;
        }
        if (meRes.ok) {
          const meData = await meRes.json();
          if (meData?.setup_required) {
            router.push("/setup");
            router.refresh();
            return;
          }
          markSetupCompletedCache(meData?.username || cleanUsername, 7);
        }
      } catch {
        // Fall through to dashboard (SetupGuard handles onboarding redirect)
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      showErrorMessage("Unable to reach the authentication gateway. Please try again.");
    } finally {
      submitLockRef.current = false;
      setLoginLoading(false);
    }
  };

  return (
    <form onSubmit={(e) => { void handleLoginSubmit(onLogin)(e); }} className="space-y-4" autoComplete="off" noValidate>
      {/* Persistent Inline Error Alert (never auto-expires) */}
      {loginError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive flex items-start justify-between gap-2.5"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="leading-snug font-medium text-foreground">{loginError}</p>
              {showRenewHint && (
                <Link
                  href={`/renew-license?username=${encodeURIComponent(errorUsername)}`}
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  Renew activation key
                </Link>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLoginError("")}
            className="min-w-8 min-h-8 -my-1 -mr-1 rounded-lg hover:bg-destructive/15 flex items-center justify-center text-foreground/70 hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/60"
            aria-label="Dismiss sign in error"
          >
            ✕
          </button>
        </div>
      )}

      {!_hideHeadline && (
        <div className="space-y-1 text-left">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Let&apos;s get you signed in
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Enter your username and password to continue
          </p>
        </div>
      )}

      {/* Username (User ID only, browser email/address autofill disabled) */}
      <div className="space-y-1.5 text-left">
        <label
          htmlFor="auth_user_id"
          className="block text-xs font-medium text-foreground"
        >
          Username
        </label>
        <input
          id="auth_user_id"
          {...loginReg("user_id")}
          type="text"
          autoComplete="off"
          aria-autocomplete="none"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          aria-invalid={Boolean(loginErr.user_id)}
          aria-describedby={loginErr.user_id ? "auth_user_err" : undefined}
          placeholder="Enter User ID"
          className={`min-h-11 h-11 w-full rounded-xl border bg-secondary/60 px-3.5 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
            loginErr.user_id
              ? "border-destructive focus-visible:border-destructive"
              : "border-border hover:border-foreground/25 focus-visible:border-primary focus-visible:bg-card"
          }`}
        />
        {loginErr.user_id && (
          <p id="auth_user_err" className="text-xs text-destructive flex items-center gap-1.5">
            <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{loginErr.user_id.message}</span>
          </p>
        )}
      </div>

      {/* Password + Inline Forgot Password Link */}
      <div className="space-y-1.5 text-left">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="auth_credential_key"
            className="block text-xs font-medium text-foreground"
          >
            Password
          </label>
          <Link
            href="/reset-password"
            className="inline-flex min-h-11 items-center text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-md px-2 -mr-2"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <input
            id="auth_credential_key"
            {...loginReg("password")}
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            aria-invalid={Boolean(loginErr.password)}
            aria-describedby={
              [loginErr.password ? "auth_pwd_err" : "", capsLockOn ? "auth_caps_hint" : ""]
                .filter(Boolean)
                .join(" ") || undefined
            }
            onKeyUp={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
            onKeyDown={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
            placeholder="Enter your password"
            className={`min-h-11 h-11 w-full rounded-xl border bg-secondary/60 pl-3.5 pr-12 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
              loginErr.password
                ? "border-destructive focus-visible:border-destructive"
                : "border-border hover:border-foreground/25 focus-visible:border-primary focus-visible:bg-card"
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute inset-y-0 right-0 min-w-11 min-h-11 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
          </button>
        </div>
        {capsLockOn && (
          <p id="auth_caps_hint" role="status" className="text-[11px] font-medium text-warning">
            Caps Lock is enabled
          </p>
        )}
        {loginErr.password && (
          <p id="auth_pwd_err" className="text-xs text-destructive flex items-center gap-1.5">
            <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{loginErr.password.message}</span>
          </p>
        )}
      </div>

      {/* Primary Action Button (Server presets & manages persistent session via Session ID) */}
      <div className="pt-1">
        <button
          type="submit"
          disabled={loginLoading}
          aria-busy={loginLoading}
          className="w-full min-h-11 h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-sm transition-[background-color,transform] duration-150 ease-out active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          {loginLoading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Signing in…</span>
            </>
          ) : (
            <span>Sign In</span>
          )}
        </button>
      </div>

      {/* Account Creation & License Recovery Links */}
      <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="inline-flex items-center gap-1">
          <span>New here?</span>
          {onSwitchMode ? (
            <button
              type="button"
              onClick={onSwitchMode}
              className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline cursor-pointer px-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              Sign Up Now
            </button>
          ) : (
            <Link
              href="/signup"
              className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline px-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              Sign Up Now
            </Link>
          )}
        </div>

        <Link
          href="/renew-license"
          className="inline-flex min-h-11 items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors px-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <KeyRound className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Renew key</span>
        </Link>
      </div>
    </form>
  );
}
