"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";

interface RoleGuardProps {
  minRole: string;
  children: React.ReactNode;
}

/**
 * Route/view-level RBAC gate powered by useCurrentUser sticky role state.
 * Renders children immediately while loading unless user role is explicitly below minRole.
 */
export function RoleGuard({ minRole, children }: RoleGuardProps) {
  const router = useRouter();
  const { isAuthenticated, isLoading, atLeast, roleLabel } = useCurrentUser();

  if (!isLoading && isAuthenticated && !atLeast(minRole)) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-500 mb-4">
          <ShieldAlert size={26} />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-1">Access Restricted</h2>
        <p className="text-sm text-muted-foreground max-w-md mb-6">
          Your current workspace role (<span className="font-semibold text-foreground">{roleLabel}</span>) does not have permission to access this administrative module.
        </p>
        <button
          type="button"
          onClick={() => router.replace("/dashboard")}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          Return to Dashboard
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
