/**
 * DataPageHeader
 * Standard page header for all ERP list pages.
 * Pattern: Page title + optional count + action buttons (New, Search, Export)
 */
import { ReactNode } from "react";

interface DataPageHeaderProps {
  title: string;
  count?: number;
  description?: string;
  actions?: ReactNode;
}

export function DataPageHeader({ title, count, description, actions }: DataPageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-6">
      <div className="min-w-0">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
          {count !== undefined && (
            <span className="text-sm font-mono text-muted-foreground">{count.toLocaleString()}</span>
          )}
        </div>
        {description && (
          <p className="text-sm text-muted-foreground mt-0.5">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </header>
  );
}
