"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandLogo, useBrandConfig } from "@/components/brand/BrandLogo";
import { AuthThemeToggle } from "./auth-theme-toggle";

export interface AuthShellProps {
  badge?: string;
  badgeIcon?: React.ReactNode;
  formTitle: string;
  formSubtitle: string;
  children: React.ReactNode;
  footerNote?: string;
  maxWidth?: string;
}

export function AuthShell({
  badge,
  badgeIcon,
  formTitle,
  formSubtitle,
  children,
  footerNote = "Server-Managed Session · Zero Cloud Dependencies",
  maxWidth = "max-w-[440px]",
}: AuthShellProps) {
  const brand = useBrandConfig();

  return (
    <div className="min-h-[100dvh] w-full bg-background text-foreground grid grid-cols-1 lg:grid-cols-12 overflow-x-clip">
      {/* Left Context Rail (Desktop Full Height) */}
      <aside className="hidden lg:flex lg:col-span-5 relative bg-background border-r border-border flex-col justify-between p-10 xl:p-14 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute -top-40 -left-28 size-[500px] rounded-full bg-primary/12 blur-[120px]" />
        </div>

        <div className="relative z-10">
          <BrandLogo size={34} showBadge />
        </div>

        <div className="relative z-10 space-y-4 my-auto max-w-md">
          {badge && (
            <div className="inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-muted-foreground">
              {badgeIcon || <ShieldCheck className="size-4 shrink-0 text-success" aria-hidden="true" />}
              <span>{badge}</span>
            </div>
          )}
          <h2 className="text-3xl font-semibold tracking-tight text-foreground leading-snug">
            {formTitle}
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {formSubtitle}
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="size-2 rounded-full bg-success shrink-0" aria-hidden="true" />
          <span>{footerNote}</span>
        </div>
      </aside>

      {/* Right Interactive Form Pane */}
      <section className="lg:col-span-7 bg-card flex flex-col justify-between px-6 py-6 sm:px-10 sm:py-8 xl:px-16 xl:py-10 min-h-[100dvh]">
        <header className="flex items-center justify-between gap-3">
          <div className="lg:hidden">
            <BrandLogo size={32} showBadge />
          </div>
          <Link
            href="/login"
            className="hidden lg:inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-secondary/50 px-3.5 text-xs font-medium text-foreground hover:bg-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to Sign In</span>
          </Link>

          <div className="flex items-center gap-2">
            <AuthThemeToggle />
            <Link
              href="/login"
              className="lg:hidden inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-secondary/50 px-3.5 text-xs font-medium text-foreground hover:bg-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          </div>
        </header>

        <main className={`w-full ${maxWidth} mx-auto my-auto py-8 space-y-6`}>
          <div className="space-y-1.5 lg:hidden text-left">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {formTitle}
            </h1>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {formSubtitle}
            </p>
          </div>
          <div className="hidden lg:block space-y-1 text-left">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {formTitle}
            </h1>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Verify credentials and continue
            </p>
          </div>

          <div>{children}</div>
        </main>

        <footer className="text-xs text-muted-foreground pt-2 border-t border-border/60 flex items-center justify-between">
          <span>© {new Date().getFullYear()} {brand.name}</span>
          <span>{footerNote}</span>
        </footer>
      </section>
    </div>
  );
}
