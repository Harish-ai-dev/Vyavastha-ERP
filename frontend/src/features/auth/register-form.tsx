"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, RegisterFormData, formatActivationKey } from "./schemas";
import {
  Building2,
  User,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Check,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

const KEY_FORMAT_REGEX = /^VEDA-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function RegisterForm({
  onSwitchMode,
  hideSignInLink = false,
  _hideHeadline = false,
}: {
  onSwitchMode?: () => void;
  hideSignInLink?: boolean;
  _hideHeadline?: boolean;
}) {
  const router = useRouter();
  const [registerError, setRegisterError] = useState("");
  const [registerSuccess, setRegisterSuccess] = useState(false);
  const [registerLoading, setRegisterLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const submitLockRef = useRef(false);

  const {
    register: regForm,
    handleSubmit: handleRegSubmit,
    setValue,
    control,
    formState: { errors: regErr },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      company_name: "",
      username: "",
      license_key: "",
      password: "",
      confirm_password: "",
    },
  });

  const passwordValue = useWatch({ control, name: "password" }) || "";
  const licenseKeyValue = useWatch({ control, name: "license_key" }) || "";
  const formattedKeyPreview = formatActivationKey(licenseKeyValue);
  const isKeyFormatValid = KEY_FORMAT_REGEX.test(formattedKeyPreview);

  const getPasswordStrength = () => {
    let score = 0;
    if (passwordValue.length >= 6) score++;
    if (/[A-Z]/.test(passwordValue) && /[0-9]/.test(passwordValue)) score++;
    if (/[^A-Za-z0-9]/.test(passwordValue) && passwordValue.length >= 8) score++;
    return score;
  };
  const strengthScore = getPasswordStrength();

  const showErrorMessage = (msg: string) => {
    setRegisterError(msg);
    toast.error(msg, {
      position: "top-center",
      duration: 5000,
      id: "auth-reg-error",
    });
  };

  const onRegister = async (data: RegisterFormData) => {
    if (submitLockRef.current || registerLoading) return;
    submitLockRef.current = true;
    setRegisterError("");
    setRegisterLoading(true);

    try {
      const resp = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const resData = await resp.json().catch(() => null);

      if (!resp.ok) {
        let errorMsg = "Registration failed";
        if (typeof resData?.error === "object" && resData?.error?.detail) {
          errorMsg = resData.error.detail;
        } else if (typeof resData?.error === "object" && resData?.error?.message) {
          errorMsg = resData.error.message;
        } else if (typeof resData?.error === "string") {
          errorMsg = resData.error;
        } else if (typeof resData?.detail === "string") {
          errorMsg = resData.detail;
        }
        throw new Error(errorMsg);
      }

      setRegisterSuccess(true);
      setTimeout(() => {
        if (onSwitchMode) {
          onSwitchMode();
        } else {
          router.push("/login");
        }
      }, 2000);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unable to register workspace. Please try again.";
      showErrorMessage(message);
    } finally {
      submitLockRef.current = false;
      setRegisterLoading(false);
    }
  };

  if (registerSuccess) {
    return (
      <div className="py-6 space-y-4 text-center rounded-2xl bg-secondary/40 border border-border p-6">
        <div className="size-12 rounded-full bg-success/15 text-success mx-auto flex items-center justify-center border border-success/25">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-semibold text-foreground">Workspace Provisioned</h2>
          <p className="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed">
            Your organization and administrator credentials are configured. Redirecting you to sign in…
          </p>
        </div>
        <div className="pt-1">
          {onSwitchMode ? (
            <button
              type="button"
              onClick={onSwitchMode}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              Sign in now
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              Sign in now
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => { void handleRegSubmit(onRegister)(e); }} className="space-y-3.5" autoComplete="off" noValidate>
      {/* Persistent Inline Error Alert */}
      {registerError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive flex items-start justify-between gap-2.5"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-snug font-medium text-foreground">{registerError}</p>
          </div>
          <button
            type="button"
            onClick={() => setRegisterError("")}
            className="min-w-8 min-h-8 -my-1 -mr-1 rounded-lg hover:bg-destructive/15 flex items-center justify-center text-foreground/70 hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/60"
            aria-label="Dismiss registration error"
          >
            ✕
          </button>
        </div>
      )}

      {!_hideHeadline && (
        <div className="space-y-1 text-left">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Create Account</h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Configure your organization identity and root administrator access
          </p>
        </div>
      )}

      {/* Company + Admin Username Row on desktop */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
        <div className="space-y-1.5">
          <label htmlFor="company_name" className="block text-xs font-medium text-foreground">
            Organization Name
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
              <Building2 className="size-4" aria-hidden="true" />
            </div>
            <input
              id="company_name"
              {...regForm("company_name")}
              type="text"
              autoComplete="organization"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={Boolean(regErr.company_name)}
              aria-describedby={regErr.company_name ? "reg_company_err" : undefined}
              placeholder="Enter company name"
              className={`min-h-11 h-11 w-full rounded-xl border bg-secondary/60 pl-10 pr-3 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                regErr.company_name
                  ? "border-destructive focus-visible:border-destructive"
                  : "border-border hover:border-foreground/25 focus-visible:border-primary focus-visible:bg-card"
              }`}
            />
          </div>
          {regErr.company_name && (
            <p id="reg_company_err" className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{regErr.company_name.message}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg_user_id" className="block text-xs font-medium text-foreground">
            Username
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
              <User className="size-4" aria-hidden="true" />
            </div>
            <input
              id="reg_user_id"
              {...regForm("username")}
              type="text"
              autoComplete="off"
              aria-autocomplete="none"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(regErr.username)}
              aria-describedby={regErr.username ? "reg_user_err" : undefined}
              placeholder="Enter User ID"
              className={`min-h-11 h-11 w-full rounded-xl border bg-secondary/60 pl-10 pr-3 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                regErr.username
                  ? "border-destructive focus-visible:border-destructive"
                  : "border-border hover:border-foreground/25 focus-visible:border-primary focus-visible:bg-card"
              }`}
            />
          </div>
          {regErr.username && (
            <p id="reg_user_err" className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{regErr.username.message}</span>
            </p>
          )}
        </div>
      </div>

      {/* Activation Key */}
      <div className="space-y-1.5 text-left">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="reg_license_key" className="block text-xs font-medium text-foreground">
            Activation Key <span className="text-destructive">*</span>
          </label>
          {isKeyFormatValid && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success/15 border border-success/30 px-2 py-0.5 text-[11px] font-medium text-success">
              <Check className="size-3" aria-hidden="true" />
              Valid format
            </span>
          )}
        </div>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
            <KeyRound className="size-4" aria-hidden="true" />
          </div>
          <input
            id="reg_license_key"
            {...regForm("license_key")}
            type="text"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            onBlur={(e) => {
              const formatted = formatActivationKey(e.target.value);
              if (formatted !== e.target.value) {
                setValue("license_key", formatted, { shouldValidate: true });
              }
            }}
            aria-invalid={Boolean(regErr.license_key)}
            aria-describedby={regErr.license_key ? "reg_key_err" : "reg_key_help"}
            placeholder="VEDA-XXXX-XXXX"
            className={`min-h-11 h-11 w-full rounded-xl border bg-secondary/60 pl-10 pr-3 text-base sm:text-sm text-foreground placeholder:text-muted-foreground uppercase font-mono tracking-wider transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
              regErr.license_key
                ? "border-destructive focus-visible:border-destructive"
                : isKeyFormatValid
                ? "border-success/60 focus-visible:border-success"
                : "border-border hover:border-foreground/25 focus-visible:border-primary focus-visible:bg-card"
            }`}
          />
        </div>
        {regErr.license_key ? (
          <p id="reg_key_err" className="text-xs text-destructive flex items-center gap-1">
            <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{regErr.license_key.message}</span>
          </p>
        ) : (
          <p id="reg_key_help" className="text-[11px] text-muted-foreground leading-tight">
            Paste your administrator-issued VEDA activation key.
          </p>
        )}
      </div>

      {/* Password & Confirm Password (generous widths prevent clipped placeholders) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
        <div className="space-y-1.5">
          <label htmlFor="reg_secret_field" className="block text-xs font-medium text-foreground">
            Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
              <Lock className="size-4" aria-hidden="true" />
            </div>
            <input
              id="reg_secret_field"
              {...regForm("password")}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              onKeyUp={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
              onKeyDown={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
              aria-invalid={Boolean(regErr.password)}
              aria-describedby={regErr.password ? "reg_pwd_err" : "reg_pwd_help"}
              placeholder="Min. 6 characters"
              className={`min-h-11 h-11 w-full rounded-xl border bg-secondary/60 pl-10 pr-11 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                regErr.password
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
          {regErr.password && (
            <p id="reg_pwd_err" className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{regErr.password.message}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg_confirm_field" className="block text-xs font-medium text-foreground">
            Confirm Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
              <Lock className="size-4" aria-hidden="true" />
            </div>
            <input
              id="reg_confirm_field"
              {...regForm("confirm_password")}
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              aria-invalid={Boolean(regErr.confirm_password)}
              aria-describedby={regErr.confirm_password ? "reg_confirm_err" : undefined}
              placeholder="Repeat password"
              className={`min-h-11 h-11 w-full rounded-xl border bg-secondary/60 pl-10 pr-11 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                regErr.confirm_password
                  ? "border-destructive focus-visible:border-destructive"
                  : "border-border hover:border-foreground/25 focus-visible:border-primary focus-visible:bg-card"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 min-w-11 min-h-11 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              aria-pressed={showConfirmPassword}
            >
              {showConfirmPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
            </button>
          </div>
          {regErr.confirm_password && (
            <p id="reg_confirm_err" className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{regErr.confirm_password.message}</span>
            </p>
          )}
        </div>
      </div>

      {capsLockOn && (
        <p role="status" className="text-[11px] font-medium text-warning">
          Caps Lock is enabled
        </p>
      )}

      {/* Password Rule Guidance & Strength Meter */}
      <div id="reg_pwd_help" className="space-y-1.5 pt-0.5 text-left">
        <div className="flex gap-1.5 h-1.5">
          <div className={`flex-1 rounded-full transition-colors ${passwordValue.length > 0 && strengthScore >= 1 ? "bg-warning" : "bg-secondary"}`} />
          <div className={`flex-1 rounded-full transition-colors ${passwordValue.length > 0 && strengthScore >= 2 ? "bg-primary" : "bg-secondary"}`} />
          <div className={`flex-1 rounded-full transition-colors ${passwordValue.length > 0 && strengthScore >= 3 ? "bg-success" : "bg-secondary"}`} />
        </div>
        <p className="text-[11px] text-muted-foreground">
          {passwordValue.length === 0 ? (
            "Use at least 6 characters; mix letters, numbers, and symbols for stronger security."
          ) : (
            <>
              Strength:{" "}
              <span className="font-semibold text-foreground">
                {strengthScore === 1 ? "Basic" : strengthScore === 2 ? "Standard" : strengthScore === 3 ? "Strong" : "Too short"}
              </span>
            </>
          )}
        </p>
      </div>

      {/* Primary Submit */}
      <button
        type="submit"
        disabled={registerLoading}
        aria-busy={registerLoading}
        className="w-full min-h-11 h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm shadow-sm transition-[background-color,transform] duration-150 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        {registerLoading ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>Provisioning Workspace…</span>
          </>
        ) : (
          <>
            <span>Create Enterprise Workspace</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </>
        )}
      </button>

      {!hideSignInLink && (
        <div className="pt-2.5 mt-1 border-t border-border text-center text-xs text-muted-foreground">
          <span>Already registered? </span>
          {onSwitchMode ? (
            <button
              type="button"
              onClick={onSwitchMode}
              className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline cursor-pointer px-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              Sign in to Workspace
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline px-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              Sign in to Workspace
            </Link>
          )}
        </div>
      )}
    </form>
  );
}
