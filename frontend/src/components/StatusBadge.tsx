/**
 * ERP Status Badge — semantic colors, no neon.
 * Maps common ERP status strings to appropriate visual indicators.
 */

type StatusVariant = "success" | "warning" | "error" | "info" | "neutral";

const variantMap: Record<string, StatusVariant> = {
  // Positive
  paid: "success",
  confirmed: "success",
  approved: "success",
  completed: "success",
  delivered: "success",
  active: "success",
  won: "success",
  accepted: "success",
  // Warning
  pending: "warning",
  draft: "warning",
  "in progress": "warning",
  processing: "warning",
  partial: "warning",
  open: "warning",
  // Error
  overdue: "error",
  cancelled: "error",
  rejected: "error",
  failed: "error",
  lost: "error",
  expired: "error",
  // Info
  sent: "info",
  "in transit": "info",
  submitted: "info",
  quoted: "info",
  // Neutral
  archived: "neutral",
  inactive: "neutral",
  closed: "neutral",
};

const variantClasses: Record<StatusVariant, string> = {
  success: "bg-success/10 text-success border-success/25",
  warning: "bg-warning/10 text-warning border-warning/25",
  error: "bg-destructive/10 text-destructive border-destructive/25",
  info: "bg-info/10 text-info border-info/25",
  neutral: "bg-muted text-muted-foreground border-border",
};

const dotClasses: Record<StatusVariant, string> = {
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-destructive",
  info: "bg-info",
  neutral: "bg-muted-foreground",
};

interface StatusBadgeProps {
  status: string;
  /** Override the auto-detected variant */
  variant?: StatusVariant;
  className?: string;
}

export function StatusBadge({ status, variant, className = "" }: StatusBadgeProps) {
  const resolved = variant ?? variantMap[status.toLowerCase()] ?? "neutral";
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium tracking-wide whitespace-nowrap",
        variantClasses[resolved],
        className,
      ].join(" ")}
    >
      <span className={`size-1.5 rounded-full shrink-0 ${dotClasses[resolved]}`} />
      <span>{status}</span>
    </span>
  );
}
