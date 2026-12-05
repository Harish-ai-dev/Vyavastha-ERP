"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { 
  ArrowRight, 
  Banknote, 
  BarChart3, 
  BookOpen, 
  CreditCard, 
  Receipt, 
  Users, 
  CheckCircle2, 
  AlertCircle, 
  Database, 
  Scale, 
  FileSpreadsheet,
  Download,
  Plus,
  Layers,
  ArrowUpDown
} from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";

import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SmartDataTable } from "@/components/SmartDataTable";
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton";
import { DesktopMigrationModal } from "@/components/forms/DesktopMigrationModal";
import { FormRatingBadge } from '@/components/FormRatingBadge';

const fmtAmt = (v: number) => 
  `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type WorkspaceLink = {
  title: string;
  description: string;
  href: string;
  icon: any;
  metricLabel?: string;
  badgeTone?: "success" | "warning" | "info" | "default";
};

const workspaceLinks: WorkspaceLink[] = [
  { 
    title: "Accounts Payable", 
    description: "Manage vendor liabilities, disbursements, and supplier aging.", 
    href: "/payable", 
    icon: CreditCard,
    metricLabel: "Vendor Liabilities",
    badgeTone: "warning"
  },
  { 
    title: "Accounts Receivable", 
    description: "Track customer balances, payment reconciliation, and cash inflows.", 
    href: "/receivable", 
    icon: Receipt,
    metricLabel: "Customer Dues",
    badgeTone: "success"
  },
  { 
    title: "Chart of Accounts", 
    description: "Browse account groups, nominal ledgers, and debit/credit balances.", 
    href: "/ledgers", 
    icon: BookOpen,
    metricLabel: "General Ledger",
    badgeTone: "info"
  },
  { 
    title: "Financial Statements", 
    description: "Official Balance Sheet, Profit & Loss, and Trial Balance reports.", 
    href: "/financial-reports", 
    icon: BarChart3,
    metricLabel: "Statutory Reporting",
    badgeTone: "default"
  },
  { 
    title: "Bank Feed Reconciliation", 
    description: "Fuzzy UTR stem matching, fee tolerance checks, and automated ledger clearance.", 
    href: "/accounting/reconciliation", 
    icon: Banknote,
    metricLabel: "Fuzzy Reconciler",
    badgeTone: "success"
  },
];

export default function AccountingPage() {
  const router = useRouter();
  const [migrationOpen, setMigrationOpen] = useState(false);
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split("T")[0]);

  // Fetch Trial Balance for live equilibrium check
  const { data: trialBalanceData, isLoading: loadingTB, refetch: refetchTB } = useQuery({
    queryKey: ['trial-balance', asOfDate],
    queryFn: () => api.getTrialBalance(asOfDate),
  });

  const tbRows: any[] = useMemo(() => {
    if (!trialBalanceData) return [];
    if (Array.isArray(trialBalanceData)) return trialBalanceData;
    return trialBalanceData.rows || trialBalanceData.items || trialBalanceData.accounts || [];
  }, [trialBalanceData]);

  const totalDebit = useMemo(() => {
    if (trialBalanceData?.total_debit !== undefined) return Number(trialBalanceData.total_debit);
    return tbRows.reduce((acc, r) => acc + Number(r.debit || r.debit_balance || 0), 0);
  }, [trialBalanceData, tbRows]);

  const totalCredit = useMemo(() => {
    if (trialBalanceData?.total_credit !== undefined) return Number(trialBalanceData.total_credit);
    return tbRows.reduce((acc, r) => acc + Number(r.credit || r.credit_balance || 0), 0);
  }, [trialBalanceData, tbRows]);

  const diff = Math.abs(totalDebit - totalCredit);
  const isBalanced = diff < 0.01;

  // Columns for Trial Balance preview
  const columns: ColumnDef<any>[] = useMemo(() => [
    {
      accessorKey: "account_code",
      header: "Code",
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {row.original.account_code || row.original.code || `ACC-${row.index + 1}`}
        </span>
      ),
    },
    {
      accessorKey: "account_name",
      header: "Account / Ledger Name",
      cell: ({ row }) => (
        <div>
          <span className="font-medium text-foreground text-xs block">
            {row.original.account_name || row.original.name || "Ledger Account"}
          </span>
          <span className="text-[10px] text-muted-foreground uppercase font-mono">
            {row.original.account_type || row.original.category || "General"}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "debit",
      header: () => <div className="text-right">Debit (₹)</div>,
      cell: ({ row }) => {
        const d = Number(row.original.debit || row.original.debit_balance || 0);
        return (
          <div className="text-right font-mono text-xs font-medium text-foreground">
            {d > 0 ? fmtAmt(d) : "—"}
          </div>
        );
      },
    },
    {
      accessorKey: "credit",
      header: () => <div className="text-right">Credit (₹)</div>,
      cell: ({ row }) => {
        const c = Number(row.original.credit || row.original.credit_balance || 0);
        return (
          <div className="text-right font-mono text-xs font-medium text-foreground">
            {c > 0 ? fmtAmt(c) : "—"}
          </div>
        );
      },
    },
  ], []);

  return (
    <div className="w-full space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Accounting &amp; General Ledger
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Double-entry ledger coordination, statutory trial balance, voucher journals, and migration tools.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMigrationOpen(true)}
            className="h-9 px-3 text-xs"
          >
            <Database className="size-3.5 mr-1.5 text-primary" />
            Desktop Migration
          </Button>

          <FormRatingBadge context="voucher" className="hidden sm:inline-flex" />
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/vouchers/journal")}
            className="h-9 px-3 text-xs"
          >
            <Plus className="size-3.5 mr-1.5" />
            New Journal
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={() => router.push("/vouchers/payment")}
            className="h-9 px-3 text-xs font-semibold"
          >
            <Banknote className="size-3.5 mr-1.5" />
            New Payment
          </Button>
        </div>
      </div>

      {/* Equilibrium Health Card */}
      <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className={`size-10 rounded-xl flex items-center justify-center border shrink-0 ${
              isBalanced 
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                : 'bg-destructive/10 border-destructive/20 text-destructive'
            }`}>
              <Scale className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-foreground">
                  Double-Entry Ledger Equilibrium
                </h2>
                <Badge variant={isBalanced ? "success" : "destructive"} size="sm">
                  {isBalanced ? "In Equilibrium" : "Imbalance Detected"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isBalanced 
                  ? "All nominal, personal, and real accounts are balanced. Total Debits strictly equal Total Credits."
                  : `Debit and credit totals diverge by ₹${diff.toLocaleString('en-IN', { minimumFractionDigits: 2 })}. Review unposted vouchers.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="text-right">
              <span className="text-muted-foreground block text-[10px] uppercase">Total Debits</span>
              <span className="font-bold text-foreground text-sm">{fmtAmt(totalDebit)}</span>
            </div>
            <div className="text-right">
              <span className="text-muted-foreground block text-[10px] uppercase">Total Credits</span>
              <span className="font-bold text-foreground text-sm">{fmtAmt(totalCredit)}</span>
            </div>
          </div>
        </div>

        <div className="pt-3.5 flex flex-wrap items-center justify-between text-xs text-muted-foreground gap-2">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-500 inline-block animate-pulse" />
            <span>PostgreSQL Perpetual Ledger Real-time Sync</span>
          </div>
          <div className="flex items-center gap-2">
            <span>As of:</span>
            <input
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
              className="h-7 rounded border border-input bg-background px-2 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>
      </div>

      {/* Domain Navigation Workspaces */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {workspaceLinks.map(({ title, description, href, icon: Icon, metricLabel, badgeTone }) => (
          <button
            key={href}
            type="button"
            onClick={() => router.push(href)}
            className="group rounded-xl border border-border bg-card p-4 text-left hover:border-primary/50 hover:bg-muted/30 transition-all cursor-pointer shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                  <Icon className="size-4" />
                </div>
                <Badge variant={badgeTone} size="sm">
                  {metricLabel}
                </Badge>
              </div>
              <h3 className="font-semibold text-foreground text-sm group-hover:text-primary transition-colors">
                {title}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {description}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs font-medium text-primary">
              <span>Open Workspace</span>
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        ))}
      </div>

      {/* Real-Time Trial Balance Grid */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              General Ledger Trial Balance
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Live summary of all active debtor, creditor, revenue, tax, and bank ledgers.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/financial-reports")}
              className="h-8 text-xs"
            >
              <BarChart3 className="size-3.5 mr-1.5" />
              Full Statements
            </Button>
          </div>
        </div>

        <SmartDataTable
          columns={columns}
          data={tbRows}
          searchKey="account_name"
          searchPlaceholder="Search accounts by name or code..."
          isLoading={loadingTB}
          exportFileName={`Trial_Balance_${asOfDate}`}
          emptyTitle="No trial balance records found"
          emptyDescription="Record journal vouchers or post invoices to populate general ledgers."
        />
      </div>

      {/* Desktop Migration Modal */}
      <DesktopMigrationModal
        open={migrationOpen}
        onOpenChange={setMigrationOpen}
        onSuccess={() => {
          refetchTB();
        }}
      />
    </div>
  );
}
