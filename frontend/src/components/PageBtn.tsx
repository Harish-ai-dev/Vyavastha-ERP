/**
 * PageBtn — Standardised button variants for ERP pages.
 * Replaces all the inline-styled buttons across every page.
 *
 * Variants:
 *   primary   — indigo filled (New, Save, Confirm)
 *   secondary — muted outlined (Export, Filter)
 *   ghost     — transparent (Cancel, Back)
 *   danger    — red outlined (Delete)
 *   icon      — square icon-only button
 */
import { ReactNode, ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "icon";
type Size = "sm" | "md";

interface PageBtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  children?: ReactNode;
}

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:bg-primary/90 border-transparent",
  secondary:
    "bg-transparent text-foreground border-border hover:bg-muted",
  ghost:
    "bg-transparent text-muted-foreground border-transparent hover:text-foreground hover:bg-muted",
  danger:
    "bg-transparent text-red-400 border-red-400/40 hover:bg-red-400/10",
  icon:
    "bg-transparent text-muted-foreground border-border hover:bg-muted hover:text-foreground",
};

const sizeClasses: Record<Size, string> = {
  sm: "min-h-9 px-2.5 text-[12px] gap-1.5",
  md: "min-h-11 px-3.5 text-[13px] gap-2",
};

export function PageBtn({
  variant = "secondary",
  size = "md",
  icon,
  children,
  className = "",
  ...props
}: PageBtnProps) {
  const isIcon = variant === "icon" || (!children && icon);
  return (
    <button
      {...props}
      className={[
        "inline-flex items-center justify-center font-medium rounded-lg border",
        "transition-colors duration-100 ease-out active:translate-y-px select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none",
        isIcon ? "w-11 h-11 p-0" : sizeClasses[size],
        variantClasses[variant],
        className,
      ].join(" ")}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </button>
  );
}
