/**
 * FormSection — Section header + input grid for ERP forms.
 * Replaces the inconsistent colored h3 section headers (purple, indigo, orange) across forms.
 *
 * Usage:
 *   <FormSection title="General Info" columns={3}>
 *     <FormField label="Party Name"><input ... /></FormField>
 *     ...
 *   </FormSection>
 */
import { ReactNode } from "react";

interface FormSectionProps {
  title: string;
  description?: string;
  columns?: 1 | 2 | 3 | 4;
  children: ReactNode;
  className?: string;
}

const colsMap: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 md:grid-cols-2 lg:grid-cols-4",
};

export function FormSection({ title, description, columns = 2, children, className = "" }: FormSectionProps) {
  return (
    <section className={`mb-8 ${className}`}>
      {/* Unified section header — single color, flat border */}
      <div className="border-b border-border pb-2 mb-5">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && (
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        )}
      </div>
      <div className={`grid ${colsMap[columns]} gap-x-6 gap-y-4`}>{children}</div>
    </section>
  );
}

interface FormFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  /** span across columns */
  colSpan?: 1 | 2 | 3;
  children: ReactNode;
}

const colSpanMap: Record<number, string> = {
  1: "",
  2: "md:col-span-2",
  3: "md:col-span-3",
};

export function FormField({ label, required, error, hint, colSpan = 1, children }: FormFieldProps) {
  return (
    <div className={colSpan > 1 ? colSpanMap[colSpan] : ""}>
      <label className="text-sm font-medium text-foreground/85 mb-1.5 block">
        {label}
        {required && <span className="text-red-400 ml-0.5">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
      {hint && !error && <p className="text-xs text-muted-foreground/70 mt-1">{hint}</p>}
    </div>
  );
}

/** Standard text input styling — apply this className to all ERP <input> and <select> */
export const inputClass =
  "flex min-h-11 w-full rounded-lg border border-input bg-background/50 px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground/60 hover:border-muted-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50";

export const textareaClass =
  "flex w-full rounded-lg border border-input bg-background/50 px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground/60 hover:border-muted-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50 resize-none";

export const selectClass =
  "flex min-h-11 w-full rounded-lg border border-input bg-background/50 px-3 py-2 text-sm text-foreground shadow-sm transition-colors hover:border-muted-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50 appearance-none";
