"use client";

import * as React from "react";
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { 
  ChevronDown, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Download, 
  SlidersHorizontal, 
  Search, 
  X, 
  FileSpreadsheet, 
  Layers 
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { cn } from "@/lib/utils";

export interface SmartDataTableProps<TData, TValue = any> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchKey?: string;
  searchPlaceholder?: string;
  isLoading?: boolean;
  isError?: boolean;
  errorTitle?: string;
  errorDescription?: string;
  onRowClick?: (row: TData) => void;
  bulkActions?: (selectedRows: TData[], clearSelection: () => void) => React.ReactNode;
  toolbarExtra?: React.ReactNode;
  exportFileName?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
}

export function SmartDataTable<TData, TValue>({
  columns,
  data,
  searchKey,
  searchPlaceholder = "Search records...",
  isLoading = false,
  isError = false,
  errorTitle,
  errorDescription,
  onRowClick,
  bulkActions,
  toolbarExtra,
  exportFileName = "export",
  emptyTitle = "No records found",
  emptyDescription = "No data matches your current search or filter criteria.",
  emptyAction,
}: SmartDataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});
  const [density, setDensity] = React.useState<"comfortable" | "compact">("comfortable");
  const [globalFilter, setGlobalFilter] = React.useState("");

  const table = useReactTable({
    data,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    initialState: {
      pagination: {
        pageSize: 25,
      },
    },
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
  });

  // Export to CSV function
  const handleExportCSV = () => {
    const visibleColumns = table.getVisibleLeafColumns().filter(c => c.id !== "select" && c.id !== "actions");
    const headers = visibleColumns.map(c => {
      const header = c.columnDef.header;
      return typeof header === "string" ? header : c.id;
    });

    const rows = table.getFilteredRowModel().rows.map(row => {
      return visibleColumns.map(c => {
        const val = row.getValue(c.id);
        if (val === null || val === undefined) return '""';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      }).join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${exportFileName}_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const selectedRows = table.getSelectedRowModel().rows.map(r => r.original);
  const clearSelection = () => setRowSelection({});

  return (
    <div className="w-full space-y-3.5">
      {/* Table Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2 max-w-md">
          {searchKey && (
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" aria-hidden="true" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder || "Search table records"}
                value={(table.getColumn(searchKey)?.getFilterValue() as string) ?? ""}
                onChange={(e) => table.getColumn(searchKey)?.setFilterValue(e.target.value)}
                className="h-10 sm:h-9 w-full rounded-lg border border-input bg-card/60 pl-8 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
              />
              {(table.getColumn(searchKey)?.getFilterValue() as string) && (
                <button
                  type="button"
                  aria-label="Clear search input"
                  onClick={() => table.getColumn(searchKey)?.setFilterValue("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
          {toolbarExtra}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          {/* Density Toggle */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDensity(d => d === "comfortable" ? "compact" : "comfortable")}
            title={`Switch to ${density === "comfortable" ? "Compact" : "Comfortable"} Density`}
            aria-label={`Switch to ${density === "comfortable" ? "Compact" : "Comfortable"} Density`}
            className="min-h-10 sm:min-h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Layers className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            <span className="hidden md:inline capitalize">{density}</span>
          </Button>

          {/* Export CSV */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            title="Export filtered records to CSV"
            aria-label="Export filtered records to CSV"
            className="min-h-10 sm:min-h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Download className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            <span className="hidden md:inline">Export CSV</span>
          </Button>

          {/* Column Visibility Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger 
              aria-label="Toggle visible columns"
              className="inline-flex items-center justify-center rounded-lg border border-input bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted min-h-10 sm:min-h-9 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" aria-hidden="true" />
              <span>Columns</span>
              <ChevronDown className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 bg-card border-border">
              <DropdownMenuLabel className="text-xs font-semibold">Toggle Columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="max-h-56 overflow-y-auto p-1 space-y-0.5">
                {table
                  .getAllColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => {
                    return (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        className="capitalize text-xs cursor-pointer focus-visible:ring-1 focus-visible:ring-ring"
                        checked={column.getIsVisible()}
                        onCheckedChange={(value) => column.toggleVisibility(!!value)}
                      >
                        {column.id.replace(/_/g, " ")}
                      </DropdownMenuCheckboxItem>
                    );
                  })}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Floating Bulk Actions Bar */}
      {selectedRows.length > 0 && bulkActions && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-lg border border-primary/30 bg-primary/10 text-primary-foreground backdrop-blur-md animate-in fade-in-0 slide-in-from-top-2">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <span className="inline-flex items-center justify-center size-5 rounded-full bg-primary text-primary-foreground font-bold text-[10px]">
              {selectedRows.length}
            </span>
            <span>selected of {table.getFilteredRowModel().rows.length}</span>
            <Button
              variant="ghost"
              size="xs"
              onClick={clearSelection}
              aria-label="Clear row selection"
              className="text-xs text-muted-foreground hover:text-foreground h-6 ml-1 focus-visible:ring-2 focus-visible:ring-ring"
            >
              Clear
            </Button>
          </div>
          <div className="flex items-center gap-2">
            {bulkActions(selectedRows, clearSelection)}
          </div>
        </div>
      )}

      {/* High-Performance Table Container */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
        <Table>
          <TableHeader className="bg-muted/40 border-b border-border">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="border-border hover:bg-transparent">
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const isSorted = header.column.getIsSorted();
                  const sortDirection = isSorted === "asc" ? "ascending" : isSorted === "desc" ? "descending" : "none";

                  return (
                    <TableHead
                      key={header.id}
                      aria-sort={canSort ? sortDirection : undefined}
                      className={cn(
                        "text-muted-foreground font-bold text-[11px] uppercase tracking-wider h-10 px-4",
                        canSort && "select-none"
                      )}
                    >
                      {canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          aria-label={
                            typeof header.column.columnDef.header === "string"
                              ? `Sort by ${header.column.columnDef.header}, currently ${sortDirection}`
                              : `Sort column, currently ${sortDirection}`
                          }
                          className="group inline-flex items-center gap-1.5 font-bold text-[11px] uppercase tracking-wider text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1 -mx-1 transition-colors min-h-[36px]"
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                          <span className="shrink-0">
                            {isSorted === "desc" ? (
                              <ArrowDown className="h-3 w-3 text-primary" aria-hidden="true" />
                            ) : isSorted === "asc" ? (
                              <ArrowUp className="h-3 w-3 text-primary" aria-hidden="true" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-30 group-hover:opacity-100" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </div>
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow className="hover:bg-transparent border-0">
                <TableCell colSpan={columns.length} className="p-0">
                  <TableSkeleton rows={8} cols={columns.length} />
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow className="hover:bg-transparent border-0">
                <TableCell colSpan={columns.length} className="py-6">
                  <EmptyState
                    variant="error"
                    title={errorTitle}
                    description={errorDescription}
                    nested={true}
                  />
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className={cn(
                    "border-border/60 hover:bg-muted/40 transition-colors",
                    onRowClick && "cursor-pointer",
                    density === "compact" ? "min-h-[38px]" : "min-h-[48px]"
                  )}
                  onClick={() => onRowClick && onRowClick(row.original)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        "text-foreground px-4 text-xs font-normal",
                        density === "compact" ? "py-2" : "py-3"
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent border-0">
                <TableCell colSpan={columns.length} className="py-6">
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    action={emptyAction}
                    nested={true}
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-1 py-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          <span>
            Showing{" "}
            <strong className="text-foreground font-semibold">
              {table.getFilteredRowModel().rows.length === 0
                ? 0
                : table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}
            </strong>{" "}
            to{" "}
            <strong className="text-foreground font-semibold">
              {Math.min(
                (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
                table.getFilteredRowModel().rows.length
              )}
            </strong>{" "}
            of{" "}
            <strong className="text-foreground font-semibold">
              {table.getFilteredRowModel().rows.length}
            </strong>{" "}
            records
          </span>

          <div className="flex items-center gap-1.5 pl-3 border-l border-border">
            <span>Rows:</span>
            <select
              aria-label="Rows per page"
              value={table.getState().pagination.pageSize}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
              className="h-8 rounded-md border border-input bg-card px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {[10, 25, 50, 100].map((pageSize) => (
                <option key={pageSize} value={pageSize}>
                  {pageSize}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
            aria-label="Go to first page"
            className="min-h-8 px-2.5 text-xs focus-visible:ring-2 focus-visible:ring-ring"
          >
            First
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Go to previous page"
            className="min-h-8 px-2.5 text-xs focus-visible:ring-2 focus-visible:ring-ring"
          >
            Prev
          </Button>

          <span className="px-2 text-xs font-mono font-medium text-foreground">
            {table.getState().pagination.pageIndex + 1} / {Math.max(1, table.getPageCount())}
          </span>

          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Go to next page"
            className="min-h-8 px-2.5 text-xs focus-visible:ring-2 focus-visible:ring-ring"
          >
            Next
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
            aria-label="Go to last page"
            className="min-h-8 px-2.5 text-xs focus-visible:ring-2 focus-visible:ring-ring"
          >
            Last
          </Button>
        </div>
      </div>
    </div>
  );
}
