"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { User, Lock, KeyRound, Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, ShieldAlert, ArrowRight } from "lucide-react";
import Link from "next/link";
import { formatActivationKey } from "./schemas";

interface ResetPasswordFormData {
  username: string;
  activation_key: string;
  new_password: string;
  confirm_password: string;
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [resetError, setResetError] = useState("");
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const submitLockRef = useRef(false);

  const { register: resetForm, handleSubmit: handleResetSubmit, setValue, control } = useForm<ResetPasswordFormData>();

  const newPassword = useWatch({ control, name: "new_password" }) || "";

  const getPasswordStrength = () => {
    let score = 0;
    if (newPassword.length >= 6) score++;
    if (/[A-Z]/.test(newPassword) && /[0-9]/.test(newPassword)) score++;
    if (/[^A-Za-z0-9]/.test(newPassword) && newPassword.length >= 8) score++;
    return score;
  };
  const strengthScore = getPasswordStrength();

  const onReset = async (data: ResetPasswordFormData) => {
    if (submitLockRef.current || resetLoading) return;
    setResetError("");

    if (data.new_password !== data.confirm_password) {
      setResetError("Passwords do not match");
      return;
    }

    if (data.new_password.length < 6) {
      setResetError("Choose a password with at least 6 characters");
      return;
    }

    submitLockRef.current = true;
    setResetLoading(true);

    try {
      const resp = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: data.username.trim(),
          activation_key: formatActivationKey(data.activation_key),
          new_password: data.new_password,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => null);
        throw new Error(errData?.error || errData?.detail || "Password reset failed");
      }

      setResetSuccess(true);
      setTimeout(() => {
        router.push("/login");
      }, 2500);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "An unexpected error occurred during password reset";
      setResetError(message);
    } finally {
      submitLockRef.current = false;
      setResetLoading(false);
    }
  };

  if (resetSuccess) {
    return (
      <div className="py-6 space-y-4 text-center rounded-xl bg-secondary/40 border border-border p-6">
        <div className="size-12 rounded-full bg-success/15 text-success mx-auto flex items-center justify-center border border-success/25">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-semibold text-foreground">Password Reset Successfully</h2>
          <p className="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed">
            Your security credentials have been updated and active session tokens revoked. Redirecting you to sign in…
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            Sign in now
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => { void handleResetSubmit(onReset)(e); }} className="space-y-3.5" noValidate>
      <div className="rounded-xl border border-border bg-secondary/40 p-3 text-xs text-muted-foreground flex items-start gap-2.5">
        <ShieldAlert className="size-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
        <span className="leading-relaxed">
          Verify account ownership using your organization recovery or activation key (<span className="font-mono text-foreground font-semibold">VEDA-XXXX-XXXX</span>).
        </span>
      </div>

      {resetError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-foreground flex items-start gap-2.5"
        >
          <AlertCircle className="size-4 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-relaxed">{resetError}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="reset_user_id" className="block text-xs font-medium text-foreground">
          Username
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
            <User className="size-4" aria-hidden="true" />
          </div>
          <input
            id="reset_user_id"
            {...resetForm("username", { required: true })}
            type="text"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Enter User ID"
            className="min-h-11 h-11 w-full rounded-xl border border-border bg-secondary/60 pl-10 pr-3 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary focus-visible:bg-card"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="reset_key" className="block text-xs font-medium text-foreground">
          Enterprise Recovery / Activation Key
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
            <KeyRound className="size-4" aria-hidden="true" />
          </div>
          <input
            id="reset_key"
            {...resetForm("activation_key", { required: true })}
            type="text"
            onBlur={(e) => setValue("activation_key", formatActivationKey(e.target.value))}
            placeholder="VEDA-XXXX-XXXX"
            className="min-h-11 h-11 w-full rounded-xl border border-border bg-secondary/60 pl-10 pr-3 text-base sm:text-sm text-foreground font-mono uppercase tracking-wider placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary focus-visible:bg-card"
          />
        </div>
      </div>

      <div className="space-y-3.5 pt-1">
        <div className="space-y-1.5">
          <label htmlFor="new_password" className="block text-xs font-medium text-foreground">
            New Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
              <Lock className="size-4" aria-hidden="true" />
            </div>
            <input
              id="new_password"
              {...resetForm("new_password", { required: true })}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Min. 6 characters"
              className="min-h-11 h-11 w-full rounded-xl border border-border bg-secondary/60 pl-10 pr-11 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary focus-visible:bg-card"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 min-w-11 min-h-11 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              aria-label={showPassword ? "Hide new password" : "Show new password"}
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="confirm_password" className="block text-xs font-medium text-foreground">
            Confirm Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
              <Lock className="size-4" aria-hidden="true" />
            </div>
            <input
              id="confirm_password"
              {...resetForm("confirm_password", { required: true })}
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Repeat password"
              className="min-h-11 h-11 w-full rounded-xl border border-border bg-secondary/60 pl-10 pr-11 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary focus-visible:bg-card"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 min-w-11 min-h-11 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
            >
              {showConfirmPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      {newPassword.length > 0 && (
        <div className="space-y-1 pt-0.5">
          <div className="flex gap-1.5 h-1.5">
            <div className={`flex-1 rounded-full ${strengthScore >= 1 ? "bg-warning" : "bg-secondary"}`} />
            <div className={`flex-1 rounded-full ${strengthScore >= 2 ? "bg-primary" : "bg-secondary"}`} />
            <div className={`flex-1 rounded-full ${strengthScore >= 3 ? "bg-success" : "bg-secondary"}`} />
          </div>
          <span className="text-[11px] text-muted-foreground font-mono">
            Complexity: {strengthScore === 1 ? "Basic" : strengthScore === 2 ? "Standard" : strengthScore === 3 ? "Strong" : "Weak"}
          </span>
        </div>
      )}

      <button
        type="submit"
        disabled={resetLoading}
        aria-busy={resetLoading}
        className="w-full min-h-11 h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground active:scale-[0.98] text-sm font-semibold transition-[background-color,transform] duration-150 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm mt-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        {resetLoading ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>Verifying Key & Resetting…</span>
          </>
        ) : (
          <>
            <span>Reset Password</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </>
        )}
      </button>

      <div className="pt-2.5 text-center text-xs text-muted-foreground border-t border-border">
        Remembered your password?{" "}
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline px-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          Sign in
        </Link>
      </div>
    </form>
  );
}
