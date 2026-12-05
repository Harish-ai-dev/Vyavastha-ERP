/**
 * EmptyState — Unified empty/error state for ERP data tables.
 * Variants: empty | error | network | permission
 * ponytail: minimal, no new deps, re-uses lucide icons already installed.
 */
import { ReactNode } from "react";
import { Inbox, WifiOff, AlertTriangle, ShieldOff } from "lucide-react";

type Variant = "empty" | "error" | "network" | "permission";

const DEFAULTS: Record<Variant, { icon: ReactNode; title: string; description: string }> = {
  empty: {
    icon: <Inbox className="size-10" />,
    title: "No records found",
    description: "No data matches your current search or filter criteria.",
  },
  error: {
    icon: <AlertTriangle className="size-10 text-destructive/70" />,
    title: "Something went wrong",
    description: "An error occurred while loading data. Please try again.",
  },
  network: {
    icon: <WifiOff className="size-10 text-amber-500/70" />,
    title: "Unable to connect",
    description: "The backend server is unreachable. Check that the server is running.",
  },
  permission: {
    icon: <ShieldOff className="size-10 text-rose-500/70" />,
    title: "Access denied",
    description: "You don't have permission to view this data. Contact your administrator.",
  },
};

interface EmptyStateProps {
  /** Semantic variant controls default icon, title, and description */
  variant?: Variant;
  title?: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  nested?: boolean;
}

export function EmptyState({
  variant = "empty",
  title,
  description,
  action,
  icon,
  nested = false,
}: EmptyStateProps) {
  const defaults = DEFAULTS[variant];
  const resolvedIcon = icon ?? defaults.icon;
  const resolvedTitle = title ?? defaults.title;
  const resolvedDesc = description ?? defaults.description;

  const borderColor =
    variant === "error"
      ? "border-destructive/30"
      : variant === "network"
        ? "border-amber-500/30"
        : variant === "permission"
          ? "border-rose-500/30"
          : "border-border";

  return (
    <section
      className={`flex flex-col items-center justify-center ${nested ? 'py-8 px-4' : 'py-14 px-6 border border-dashed rounded-xl bg-card/30'} gap-2.5 text-center ${nested ? '' : borderColor}`}
      role={variant === "error" || variant === "network" ? "alert" : undefined}
    >
      {resolvedIcon && (
        <div className="text-muted-foreground/40">{resolvedIcon}</div>
      )}
      <div>
        <p className="text-sm font-medium text-foreground">{resolvedTitle}</p>
        {resolvedDesc && (
          <p className="text-sm text-muted-foreground mt-1 max-w-xs">{resolvedDesc}</p>
        )}
      </div>
      {action && <div className="mt-2">{action}</div>}
    </section>
  );
}
