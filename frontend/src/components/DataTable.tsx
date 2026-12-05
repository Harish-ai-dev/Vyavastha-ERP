/**
 * ERP Data Table — anti-slop, zero neon, high-density.
 *
 * Usage:
 *   <DataTable
 *     columns={[{ key: "invoice_no", label: "Invoice #", mono: true }, ...]}
 *     rows={data}
 *     onRowClick={(row) => router.push(`/invoices/${row.id}`)}
 *     actions={(row) => <RowActions row={row} />}
 *     loading={loading}
 *     empty={<EmptyState ... />}
 *   />
 */
import React, { ReactNode } from "react";

export interface Column<T = Record<string, unknown>> {
  key: keyof T | string;
  label: string;
  /** render as monospace (amounts, codes, dates) */
  mono?: boolean;
  /** text alignment */
  align?: "left" | "right" | "center";
  /** custom cell renderer */
  render?: (value: unknown, row: T) => ReactNode;
  /** column min width */
  minWidth?: number;
}

interface DataTableProps<T extends Record<string, unknown>> {
  columns: Column<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
  /** renders in the last column */
  actions?: (row: T) => ReactNode;
  loading?: boolean;
  empty?: ReactNode;
  className?: string;
}

function getCellValue<T extends Record<string, unknown>>(row: T, key: string): unknown {
  return key.split(".").reduce<unknown>((acc, k) => {
    if (acc && typeof acc === "object") return (acc as Record<string, unknown>)[k];
    return undefined;
  }, row);
}

export function DataTable<T extends Record<string, unknown>>({
  columns,
  rows,
  onRowClick,
  actions,
  loading = false,
  empty,
  className = "",
}: DataTableProps<T>) {
  const hasActions = Boolean(actions);

  if (loading) {
    return (
      <div className={`w-full overflow-x-auto rounded-xl border border-border bg-card/50 shadow-sm ${className}`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className={`px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground ${col.align === "right" ? "text-right" : ""}`}
                >
                  {col.label}
                </th>
              ))}
              {hasActions && <th className="px-4 py-2.5 w-[110px]" />}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 8 }).map((_, i) => (
              <tr key={i} className="border-b border-border/50">
                {columns.map((col) => (
                  <td key={String(col.key)} className="px-4 py-3">
                    <div className="h-3.5 rounded bg-muted/60 animate-pulse w-3/4" />
                  </td>
                ))}
                {hasActions && (
                  <td className="px-4 py-3">
                    <div className="h-3.5 rounded bg-muted/60 animate-pulse w-16" />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (!rows.length && empty) {
    return <>{empty}</>;
  }

  return (
    <div className={`w-full overflow-x-auto rounded-xl border border-border bg-card/60 shadow-sm ${className}`}>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40 sticky top-0 backdrop-blur-md z-10">
            {columns.map((col) => (
              <th
                key={String(col.key)}
                style={col.minWidth ? { minWidth: col.minWidth } : {}}
                className={[
                  "px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap",
                  col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left",
                ].join(" ")}
              >
                {col.label}
              </th>
            ))}
            {hasActions && (
              <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground w-[110px]">
                Actions
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/50">
          {rows.map((row, i) => (
            <tr
              key={i}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={[
                "transition-colors duration-100 focus-within:bg-muted/40",
                onRowClick ? "cursor-pointer hover:bg-muted/30" : "",
              ].join(" ")}
            >
              {columns.map((col) => {
                const raw = getCellValue(row, String(col.key));
                const cell = col.render ? col.render(raw, row) : raw;
                const renderableCell =
                  typeof cell === "object" && cell !== null && !React.isValidElement(cell)
                    ? JSON.stringify(cell)
                    : (cell as ReactNode);
                return (
                  <td
                    key={String(col.key)}
                    className={[
                      "px-4 py-2.5 text-foreground whitespace-nowrap",
                      col.mono ? "font-mono text-[13px]" : "",
                      col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "",
                    ].join(" ")}
                  >
                    {renderableCell}
                  </td>
                );
              })}
              {hasActions && (
                <td
                  className="px-4 py-2.5 text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  {actions!(row)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Standard row action buttons (no colored glows) */
interface RowActionsProps {
  onEdit?: () => void;
  onDelete?: () => void;
  onPrint?: () => void;
  onView?: () => void;
  extra?: ReactNode;
}

export function RowActions({ onEdit, onDelete, onPrint, onView, extra }: RowActionsProps) {
  const btnClass =
    "inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";

  return (
    <div className="flex items-center justify-end gap-1">
      {extra}
      {onView && (
        <button onClick={onView} className={btnClass} title="View" aria-label="View record">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
      )}
      {onPrint && (
        <button onClick={onPrint} className={btnClass} title="Print" aria-label="Print record">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
        </button>
      )}
      {onEdit && (
        <button onClick={onEdit} className={btnClass} title="Edit" aria-label="Edit record">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
      )}
      {onDelete && (
        <button onClick={onDelete} className={`${btnClass} hover:text-destructive hover:border-destructive/40 hover:bg-destructive/10`} title="Delete" aria-label="Delete record">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
        </button>
      )}
    </div>
  );
}
