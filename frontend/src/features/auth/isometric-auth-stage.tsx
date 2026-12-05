"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Building2, KeyRound, ShieldCheck } from "lucide-react";
import { LoginForm } from "./login-form";
import { RegisterForm } from "./register-form";
import { LoginShowcase } from "./login-showcase";
import { AuthThemeToggle } from "./auth-theme-toggle";
import { LegalDisclosureModal, type LegalModalType } from "./legal-disclosure-modal";
import { BrandLogo, useBrandConfig } from "@/components/brand/BrandLogo";

const PROVISION_STEPS = [
  {
    step: "01",
    title: "Workspace & VEDA Key",
    desc: "Bind your organization namespace with your activation license.",
    icon: Building2,
  },
  {
    step: "02",
    title: "User Credentials",
    desc: "Set up an encrypted User ID and password with server-managed session security.",
    icon: KeyRound,
  },
  {
    step: "03",
    title: "Statutory & Ledger Setup",
    desc: "Continue to /setup for GSTIN registration and double-entry books.",
    icon: ShieldCheck,
  },
];

export function IsometricAuthStage({ defaultTab = "login" }: { defaultTab?: "login" | "register" }) {
  const router = useRouter();
  const pathname = usePathname();
  const brand = useBrandConfig();
  const [legalModal, setLegalModal] = useState<LegalModalType>(null);

  const activeTab: "login" | "register" =
    pathname === "/signup" || pathname === "/register"
      ? "register"
      : pathname === "/login"
        ? "login"
        : defaultTab;

  const handleTabChange = (tab: "login" | "register") => {
    if (tab === "login" && pathname !== "/login") {
      router.push("/login");
    } else if (tab === "register" && pathname !== "/signup") {
      router.push("/signup");
    }
  };

  if (activeTab === "login") {
    return (
      <div className="min-h-[100dvh] w-full bg-background text-foreground grid grid-cols-1 lg:grid-cols-12 overflow-x-clip">
        {/* Left Pane: Full-height Fluid Login Form Canvas */}
        <section className="lg:col-span-5 bg-card border-b lg:border-b-0 lg:border-r border-border flex flex-col justify-between px-6 py-6 sm:px-10 sm:py-8 xl:px-14 xl:py-10 min-h-[100dvh]">
          {/* Integrated Brand Header */}
          <header className="flex items-center justify-between gap-3">
            <BrandLogo size={34} showBadge />
            <div className="flex items-center gap-2">
              <AuthThemeToggle />
              <button
                type="button"
                onClick={() => handleTabChange("register")}
                className="lg:hidden inline-flex min-h-11 items-center rounded-xl border border-border bg-secondary/60 px-3.5 text-xs font-medium text-foreground hover:bg-secondary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 whitespace-nowrap shrink-0"
              >
                Sign Up
              </button>
            </div>
          </header>

          {/* Centered Focus Box Inside Full-Height Column */}
          <main className="w-full max-w-[380px] mx-auto my-auto py-8">
            <div className="mb-6">
              <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-foreground">
                Let&apos;s get you signed in
              </h1>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                Enter your username and password to access your workspace
              </p>
            </div>

            <LoginForm
              onSwitchMode={() => handleTabChange("register")}
              _hideHeadline
            />
          </main>

          {/* Quiet Legal Footer Embedded Inside Pane */}
          <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground pt-2 border-t border-border/60">
            <span>© {new Date().getFullYear()} {brand.name}</span>
            <nav aria-label="Legal disclosures" className="flex items-center gap-0.5">
              {(["security", "compliance", "terms", "privacy"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLegalModal(item)}
                  className="min-h-11 px-2 rounded-lg capitalize hover:text-foreground hover:bg-secondary/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                >
                  {item}
                </button>
              ))}
            </nav>
          </footer>
        </section>

        {/* Right Pane: Full-Screen Edge-to-Edge Showcase */}
        <aside className="hidden lg:flex lg:col-span-7 relative bg-background flex-col justify-between p-10 xl:p-16 overflow-hidden">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="absolute -top-36 -right-24 size-[540px] rounded-full bg-primary/12 blur-[130px]" />
            <div className="absolute -bottom-40 -left-24 size-[520px] rounded-full bg-primary/10 blur-[130px]" />
          </div>

          <div className="relative z-10 flex items-center justify-end">
            <button
              type="button"
              onClick={() => handleTabChange("register")}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-md px-4 text-xs font-medium text-foreground hover:bg-secondary hover:border-primary/40 transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              Create Workspace
            </button>
          </div>

          <div className="relative z-10 w-full max-w-lg mx-auto my-auto">
            <LoginShowcase onOpenLegal={setLegalModal} />
          </div>

          <div className="relative z-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-success shrink-0" aria-hidden="true" />
            <span>Server-Managed Session · Isolated Local PostgreSQL</span>
          </div>
        </aside>

        <LegalDisclosureModal type={legalModal} onClose={() => setLegalModal(null)} />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] w-full bg-background text-foreground grid grid-cols-1 lg:grid-cols-12 overflow-x-clip">
      {/* Left Rail: Full-Height Workspace Provisioning Schematic */}
      <aside className="hidden lg:flex lg:col-span-5 relative bg-background border-r border-border flex-col justify-between p-10 xl:p-14 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute -top-40 -left-28 size-[500px] rounded-full bg-primary/12 blur-[120px]" />
        </div>

        <div className="relative z-10">
          <BrandLogo size={34} showBadge />
        </div>

        <div className="relative z-10 space-y-6 my-auto py-8 max-w-md">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium text-primary mb-3">
              Automated Provisioning
            </span>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground leading-snug">
              Create Account
            </h1>
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
              Provision an isolated PostgreSQL workspace and GST-ready organization container.
            </p>
          </div>

          <div className="space-y-3">
            {PROVISION_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="flex items-start gap-3.5 rounded-2xl border border-border bg-card/85 p-3.5 shadow-2xs"
                >
                  <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-primary font-semibold">
                        {item.step}
                      </span>
                      <h2 className="text-xs font-semibold text-foreground">
                        {item.title}
                      </h2>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-normal">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="size-2 rounded-full bg-success shrink-0" aria-hidden="true" />
          <span>Local Encrypted Session · Zero Cloud Dependencies</span>
        </div>
      </aside>

      {/* Right Pane: Full-Height Registration Canvas */}
      <section className="lg:col-span-7 bg-card flex flex-col justify-between px-6 py-6 sm:px-10 sm:py-8 xl:px-16 xl:py-10 min-h-[100dvh]">
        <header className="flex items-center justify-between gap-3">
          <div className="lg:hidden">
            <BrandLogo size={32} showBadge />
          </div>
          <div className="hidden lg:block text-xs font-medium text-muted-foreground">
            Workspace Onboarding
          </div>
          <div className="flex items-center gap-2">
            <AuthThemeToggle />
            <button
              type="button"
              onClick={() => handleTabChange("login")}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-3.5 sm:px-4 text-xs font-medium text-foreground hover:bg-secondary hover:border-primary/40 transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          </div>
        </header>

        <main className="w-full max-w-[480px] mx-auto my-auto py-8">
          <div className="mb-6 lg:hidden">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Create Account
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Provision your isolated organization workspace
            </p>
          </div>

          <RegisterForm
            onSwitchMode={() => handleTabChange("login")}
            _hideHeadline
          />
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground pt-2 border-t border-border/60">
          <span>© {new Date().getFullYear()} {brand.name}</span>
          <nav aria-label="Legal disclosures" className="flex items-center gap-0.5">
            {(["security", "compliance", "terms", "privacy"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setLegalModal(item)}
                className="min-h-11 px-2 rounded-lg capitalize hover:text-foreground hover:bg-secondary/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                {item}
              </button>
            ))}
          </nav>
        </footer>
      </section>

      <LegalDisclosureModal type={legalModal} onClose={() => setLegalModal(null)} />
    </div>
  );
}
