"use client";

import { useState, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { User, Lock, KeyRound, Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import Link from "next/link";
import { formatActivationKey } from "./schemas";

interface RenewFormData {
  username: string;
  password: string;
  activation_key: string;
}

export function RenewForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialUsername = searchParams.get("username") || "";

  const [renewError, setRenewError] = useState("");
  const [renewSuccess, setRenewSuccess] = useState(false);
  const [renewLoading, setRenewLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const submitLockRef = useRef(false);

  const { register: renewForm, handleSubmit: handleRenewSubmit, setValue } = useForm<RenewFormData>({
    defaultValues: {
      username: initialUsername,
    },
  });

  const onRenew = async (data: RenewFormData) => {
    if (submitLockRef.current || renewLoading) return;
    submitLockRef.current = true;
    setRenewError("");
    setRenewLoading(true);

    try {
      const resp = await fetch("/api/auth/renew-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: data.username.trim(),
          password: data.password,
          activation_key: formatActivationKey(data.activation_key),
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => null);
        throw new Error(errData?.error || errData?.detail || "License renewal failed");
      }

      setRenewSuccess(true);
      setTimeout(() => {
        router.push("/login");
      }, 2500);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "An unexpected error occurred during license validation";
      setRenewError(message);
    } finally {
      submitLockRef.current = false;
      setRenewLoading(false);
    }
  };

  if (renewSuccess) {
    return (
      <div className="py-6 space-y-4 text-center rounded-xl bg-secondary/40 border border-border p-6">
        <div className="size-12 rounded-full bg-success/15 text-success mx-auto flex items-center justify-center border border-success/25">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-semibold text-foreground">License Key Activated</h2>
          <p className="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed">
            Your enterprise license has been renewed and session authorization updated. Redirecting to sign in…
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
    <form onSubmit={(e) => { void handleRenewSubmit(onRenew)(e); }} className="space-y-4" noValidate>
      <div className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-foreground flex items-start gap-2.5">
        <AlertTriangle className="size-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
        <span className="leading-relaxed text-muted-foreground">
          Verify administrator credentials and input a valid activation key to restore workspace access.
        </span>
      </div>

      {renewError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-foreground flex items-start gap-2.5"
        >
          <AlertCircle className="size-4 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-relaxed">{renewError}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="renew_user_id" className="block text-xs font-medium text-foreground">
          Username
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
            <User className="size-4" aria-hidden="true" />
          </div>
          <input
            id="renew_user_id"
            {...renewForm("username", { required: true })}
            defaultValue={initialUsername}
            type="text"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Enter User ID"
            className={`min-h-11 h-11 w-full rounded-xl border bg-secondary/60 pl-10 pr-3 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary ${
              initialUsername ? "opacity-80 cursor-not-allowed border-border" : "border-border focus-visible:bg-card"
            }`}
            readOnly={!!initialUsername}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="renew_password" className="block text-xs font-medium text-foreground">
          Administrator Password
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
            <Lock className="size-4" aria-hidden="true" />
          </div>
          <input
            id="renew_password"
            {...renewForm("password", { required: true })}
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter password"
            className="min-h-11 h-11 w-full rounded-xl border border-border bg-secondary/60 pl-10 pr-11 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary focus-visible:bg-card"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute inset-y-0 right-0 min-w-11 min-h-11 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="renew_key" className="block text-xs font-medium text-foreground">
          New Activation Key
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
            <KeyRound className="size-4" aria-hidden="true" />
          </div>
          <input
            id="renew_key"
            {...renewForm("activation_key", { required: true })}
            type="text"
            onBlur={(e) => setValue("activation_key", formatActivationKey(e.target.value))}
            placeholder="VEDA-XXXX-XXXX"
            className="min-h-11 h-11 w-full rounded-xl border border-border bg-secondary/60 pl-10 pr-3 text-base sm:text-sm text-foreground font-mono uppercase tracking-wider placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary focus-visible:bg-card"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={renewLoading}
        aria-busy={renewLoading}
        className="w-full min-h-11 h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground active:scale-[0.98] text-sm font-semibold transition-[background-color,transform] duration-150 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm mt-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        {renewLoading ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>Validating Key with Local Vault…</span>
          </>
        ) : (
          <>
            <span>Activate New Key</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </>
        )}
      </button>

      <div className="pt-2.5 text-center text-xs text-muted-foreground border-t border-border">
        Return to{" "}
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
