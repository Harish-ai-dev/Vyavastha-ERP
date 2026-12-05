"use client";

import { useState, useMemo, useEffect, useId } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import {
  ShoppingCart,
  ReceiptText,
  Package,
  Users,
  ClipboardList,
  FileText,
  ChevronRight,
  Plus,
  Landmark,
  TrendingUp,
  RefreshCw,
  DollarSign,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  ShieldCheck,
} from "lucide-react";
import api from "@/api/client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { MasterRatingPanel } from "@/components/MasterRatingPanel";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton";
import {
  CashFlowTrajectoryCard,
  type ExpenseSlice,
  type MonthlyTrendPoint,
  type TaxSummaryData,
  type TopClientDatum,
} from "./DashboardCharts";

interface DashboardKpis {
  total_revenue?: number;
  total_quotes?: number;
  approved_quotes?: number;
  pending_quotes?: number;
  draft_quotes?: number;
  total_clients?: number;
  total_products?: number;
  total_gst?: number;
  total_receivable?: number;
  net_retained?: number;
}

interface RecentQuotation {
  id?: number | string;
  ref_no?: string;
  client_name?: string;
  quote_date?: string;
  gross_total?: number;
  status?: string;
}

interface TreasuryAccount {
  name: string;
  amount: number;
  trend: string;
  ok: boolean;
  ifsc: string;
}

interface DashboardStatsPayload {
  kpis?: DashboardKpis;
  monthly_trends?: MonthlyTrendPoint[];
  top_clients?: TopClientDatum[];
  tax_summary?: TaxSummaryData;
  expense_breakdown?: ExpenseSlice[];
  recent_quotations?: RecentQuotation[];
  treasury_accounts?: TreasuryAccount[];
  user?: {
    id?: number | string;
    username?: string;
    role?: string;
    friendly_role?: string;
    company_name?: string;
  };
}

interface InvoiceRecord {
  id?: number | string;
  invoice_number?: string;
  voucher_no?: string;
  invoice_date?: string;
  customer_name?: string;
  party_name?: string;
  place_of_supply?: string;
  grand_total?: number;
  gross_amount?: number;
  status?: string;
}

interface CompanySettingsPayload {
  name?: string;
  bank_name?: string;
  ifsc_code?: string;
}

interface SessionUserExtras {
  name?: string | null;
  company?: string;
}

const formatINRCurrency = (v: number) =>
  `₹${Number(v || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatCompactINR = (v: number) => {
  const val = Math.abs(Number(v || 0));
  if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(1)} K`;
  return `₹${val.toFixed(0)}`;
};

function resolveFirstName(
  displayName?: string | null,
  rawUsername?: string | null
): string {
  const cleanWord = (w: string): string => {
    if (!w) return "";
    const noEmail = w.includes("@") ? w.split("@")[0] : w;
    const parts = noEmail.replace(/[._-]+/g, " ").trim().split(/\s+/);
    const first = parts[0] || "";
    if (!first) return "";
    return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
  };

  if (displayName && displayName.trim()) {
    const word = displayName.trim().split(/\s+/)[0];
    const cleaned = cleanWord(word);
    if (cleaned) return cleaned;
  }

  if (rawUsername && rawUsername.trim()) {
    const cleaned = cleanWord(rawUsername.trim());
    if (cleaned) return cleaned;
  }

  return "Administrator";
}

function getFiscalContext(date: Date = new Date()) {
  const month = date.getMonth() + 1;
  const year = date.getFullYear();
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  const quarter =
    month >= 4 && month <= 6
      ? "Q1"
      : month >= 7 && month <= 9
        ? "Q2"
        : month >= 10 && month <= 12
          ? "Q3"
          : "Q4";
  return `FY ${startYear}-${String(endYear).slice(-2)} ${quarter}`;
}

function getGreeting(date: Date = new Date()) {
  const h = date.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function mapTxStatus(
  status: string
): { label: string; variant: "success" | "warning" | "error" | "info" | "neutral" } {
  const norm = (status || "").toUpperCase();
  if (norm === "PAID") return { label: "Paid", variant: "success" };
  if (norm === "APPROVED" || norm === "ACCEPTED") {
    return { label: "Approved", variant: "success" };
  }
  if (norm === "SENT") return { label: "Sent", variant: "info" };
  if (norm === "PENDING_REVIEW" || norm === "IN REVIEW" || norm === "PENDING") {
    return { label: "In Review", variant: "warning" };
  }
  if (norm === "OVERDUE") return { label: "Overdue", variant: "error" };
  return { label: "Draft", variant: "neutral" };
}

function MiniRevenueSparkline({ values }: { values: number[] }) {
  const uid = useId().replace(/:/g, "");
  const points = values.length >= 2 ? values : [0, 0, 0, 0, 0, 0];
  const max = Math.max(...points, 1);
  const width = 160;
  const height = 28;
  const coords = points.map((v, i) => {
    const x = (i / Math.max(points.length - 1, 1)) * width;
    const y = height - 4 - (Math.max(0, v) / max) * (height - 8);
    return { x, y };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-7 overflow-visible"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`spark-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.32} />
          <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#spark-${uid})`} />
      <path
        d={linePath}
        fill="none"
        stroke="hsl(var(--primary))"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const QUICK_WORKFLOWS = [
  { label: "New Tax Invoice", path: "/invoices/new", Icon: ReceiptText },
  { label: "New Quotation", path: "/quotations/new", Icon: ShoppingCart },
  { label: "Sales Order", path: "/sales-orders/new", Icon: FileText },
  { label: "Delivery Note", path: "/delivery-notes/new", Icon: ClipboardList },
  { label: "Purchase Bill", path: "/purchases/new", Icon: Package },
  { label: "Record Payment", path: "/payments/new", Icon: DollarSign },
];

type LedgerFilter = "all" | "invoice" | "quotation";

export default function ExecutiveERPWorkspace() {
  const router = useRouter();
  const { data: session } = useSession();
  const { username: stickyUsername, roleLabel: stickyRoleLabel } = useCurrentUser();

  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [manualSyncedMs, setManualSyncedMs] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const { data: companySettings } = useQuery<CompanySettingsPayload | null>({
    queryKey: ["companySettingsDashboard"],
    queryFn: async () => {
      try {
        return await api.getSettings();
      } catch {
        return null;
      }
    },
    staleTime: 300000,
  });

  const {
    data: liveStats,
    refetch,
    dataUpdatedAt,
    isLoading: statsLoading,
    isError: statsError,
  } = useQuery<DashboardStatsPayload>({
    queryKey: ["dashboardLiveExecutiveStats"],
    queryFn: async () => api.getStats(),
    refetchInterval: 60000,
  });

  const { data: masterStats } = useQuery<Record<string, unknown> | null>({
    queryKey: ["analyticsMasterRating"],
    queryFn: () => api.getMasterRating().catch(() => null),
    staleTime: 120000,
  });

  const { data: rawInvoices, isLoading: invoicesLoading } = useQuery<InvoiceRecord[]>({
    queryKey: ["dashboardRecentInvoices"],
    queryFn: async () => {
      try {
        const res = await api.getInvoices(10);
        return Array.isArray(res) ? res : [];
      } catch {
        return [];
      }
    },
  });

  const trendValues = useMemo(() => {
    if (!Array.isArray(liveStats?.monthly_trends)) return [];
    return liveStats.monthly_trends.map((m) => Number(m.revenue || 0));
  }, [liveStats]);

  const executiveKPIs = useMemo(() => {
    const rev = Number(liveStats?.kpis?.total_revenue || 0);
    const quotesCount = Number(liveStats?.kpis?.total_quotes || 0);
    const approvedCount = Number(liveStats?.kpis?.approved_quotes || 0);
    const pendingCount = Number(liveStats?.kpis?.pending_quotes || 0);
    const gst = Number(liveStats?.kpis?.total_gst || 0);
    const retained = Number(liveStats?.kpis?.net_retained ?? 0);
    const receivable = Number(liveStats?.kpis?.total_receivable ?? 0);
    const inputItc = Number(liveStats?.tax_summary?.input_itc || 0);

    const retainedPct = rev > 0 ? Math.min(100, Math.round((retained / rev) * 100)) : 0;
    const receivablePct = rev > 0 ? Math.min(100, Math.round((receivable / rev) * 100)) : 0;
    const itcOffsetPct = gst > 0 ? Math.min(100, Math.round((inputItc / gst) * 100)) : 0;

    return [
      {
        label: "Gross Revenue",
        valueDisplay: formatCompactINR(rev),
        badge: quotesCount > 0 ? `${quotesCount} Quotes` : "Active",
        badgeTone: "success" as const,
        subnote:
          quotesCount > 0
            ? `${approvedCount} Approved · ${pendingCount} In Review`
            : "Pipeline ready for quotations",
        href: "/quotations",
        icon: TrendingUp,
        type: "sparkline" as const,
        progressPct: 0,
      },
      {
        label: "Net Retained",
        valueDisplay: formatCompactINR(retained),
        badge:
          rev > 0
            ? approvedCount > 0
              ? `${retainedPct}% Retained`
              : "Est. 40% Margin"
            : "Baseline",
        badgeTone: "success" as const,
        subnote:
          rev > 0
            ? approvedCount > 0
              ? `From ${approvedCount} approved commercial records`
              : "Estimated baseline until quotes approve"
            : "Fiscal ledger initialized",
        href: "/financial-reports",
        icon: CheckCircle2,
        type: "bar" as const,
        barTone: "bg-success",
        progressPct: retainedPct,
      },
      {
        label: "Trade Receivable",
        valueDisplay: formatCompactINR(receivable),
        badge: pendingCount > 0 ? `${pendingCount} Open Claims` : "All Clear",
        badgeTone: pendingCount > 0 ? ("warning" as const) : ("success" as const),
        subnote:
          pendingCount > 0
            ? "Awaiting customer clearance"
            : receivable > 0
              ? "Estimated open pipeline share"
              : "Zero overdue receivables",
        href: "/receivable",
        icon: Clock,
        type: "bar" as const,
        barTone: pendingCount > 0 ? "bg-warning" : "bg-success",
        progressPct: receivablePct,
      },
      {
        label: "GST Liability",
        valueDisplay: formatCompactINR(gst),
        badge: gst > 0 ? `ITC Offset ${itcOffsetPct}%` : "Compliant",
        badgeTone: "neutral" as const,
        subnote:
          gst > 0
            ? `Est. ITC Credit: ${formatCompactINR(inputItc)}`
            : "Zero tax liability accrued",
        href: "/financial-reports",
        icon: Landmark,
        type: "bar" as const,
        barTone: "bg-primary",
        progressPct: itcOffsetPct,
      },
    ];
  }, [liveStats]);

  const liveTransactions = useMemo(() => {
    const list: Array<{
      id: string;
      ref: string;
      date: string;
      type: "Tax Invoice" | "Quotation";
      kind: "invoice" | "quotation";
      account: string;
      city: string;
      amount: number;
      status: string;
      href: string;
    }> = [];

    if (Array.isArray(rawInvoices)) {
      for (const inv of rawInvoices) {
        list.push({
          id: `inv-${inv.id ?? inv.invoice_number}`,
          ref: inv.invoice_number || inv.voucher_no || `INV-${inv.id}`,
          date: inv.invoice_date || "Recent",
          type: "Tax Invoice",
          kind: "invoice",
          account: inv.customer_name || inv.party_name || "Direct Customer",
          city: inv.place_of_supply || "Registered",
          amount: Number(inv.grand_total || inv.gross_amount || 0),
          status: (inv.status || "PENDING").toUpperCase(),
          href: "/invoices",
        });
      }
    }

    if (Array.isArray(liveStats?.recent_quotations)) {
      for (const q of liveStats.recent_quotations) {
        list.push({
          id: `qtn-${q.id ?? q.ref_no}`,
          ref: q.ref_no || `QC-${q.id}`,
          date: q.quote_date || "Recent",
          type: "Quotation",
          kind: "quotation",
          account: q.client_name || "Direct Customer",
          city: "Registered",
          amount: Number(q.gross_total || 0),
          status: (q.status || "PENDING_REVIEW").toUpperCase(),
          href: "/quotations",
        });
      }
    }

    return list;
  }, [rawInvoices, liveStats]);

  const filteredTransactions = useMemo(() => {
    const scoped =
      ledgerFilter === "all"
        ? liveTransactions
        : liveTransactions.filter((tx) => tx.kind === ledgerFilter);
    return scoped.slice(0, 8);
  }, [liveTransactions, ledgerFilter]);

  const topClientDistribution = useMemo(() => {
    if (Array.isArray(liveStats?.top_clients) && liveStats.top_clients.length > 0) {
      const totalRev =
        liveStats.top_clients.reduce(
          (acc, c) => acc + Number(c.revenue || 0),
          0
        ) || 1;
      return liveStats.top_clients.map((c) => {
        const val = Number(c.revenue || 0);
        const pct = Math.max(0, Math.min(100, Math.round((val / totalRev) * 100)));
        return {
          name: c.name,
          value: val,
          pct,
        };
      });
    }
    return [];
  }, [liveStats]);

  const treasuryAccounts = useMemo<TreasuryAccount[]>(() => {
    if (
      Array.isArray(liveStats?.treasury_accounts) &&
      liveStats.treasury_accounts.length > 0
    ) {
      return liveStats.treasury_accounts;
    }
    const rev = Number(liveStats?.kpis?.total_revenue || 0);
    return [
      {
        name: companySettings?.bank_name
          ? `${companySettings.bank_name} Operating A/c`
          : "Primary Operating Treasury",
        amount: Math.round(rev * 0.65),
        trend: rev > 0 ? "Active" : "Initialized",
        ok: true,
        ifsc: companySettings?.ifsc_code || "Configured",
      },
    ];
  }, [liveStats, companySettings]);

  const taxSummary = useMemo(() => {
    const out = Number(liveStats?.tax_summary?.output_gst || 0);
    const itc = Number(liveStats?.tax_summary?.input_itc || 0);
    const net = Number(liveStats?.tax_summary?.net_gst_payable || 0);
    const offsetPct = out > 0 ? Math.min(100, Math.round((itc / out) * 100)) : 0;
    return { out, itc, net, offsetPct };
  }, [liveStats]);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const syncRelativeTime = useMemo(() => {
    const syncedAt = Math.max(manualSyncedMs, dataUpdatedAt || 0);
    if (!syncedAt) return "just now";
    const diffSec = Math.max(0, Math.floor((nowMs - syncedAt) / 1000));
    if (diffSec < 60) return "just now";
    const diffMin = Math.floor(diffSec / 60);
    return `${diffMin} min ago`;
  }, [manualSyncedMs, dataUpdatedAt, nowMs]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetch();
    const ts = Date.now();
    setManualSyncedMs(ts);
    setNowMs(ts);
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const sessionUser = session?.user as SessionUserExtras | undefined;
  const currentUsername =
    liveStats?.user?.username || stickyUsername || sessionUser?.name || "User";
  const currentUserRole =
    liveStats?.user?.friendly_role || stickyRoleLabel || "Workspace User";
  const companyName =
    liveStats?.user?.company_name ||
    companySettings?.name ||
    sessionUser?.company ||
    "Vyavastha Enterprise";

  const resolvedName = useMemo(
    () => resolveFirstName(stickyUsername || sessionUser?.name, currentUsername),
    [sessionUser, stickyUsername, currentUsername]
  );

  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const greeting = getGreeting(now);
  const fiscalContext = getFiscalContext(now);
  const dateFormatted = now.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const badgeToneClasses = {
    success: "bg-success/10 text-success border-success/25",
    warning: "bg-warning/10 text-warning border-warning/25",
    neutral: "bg-secondary text-muted-foreground border-border",
  };

  return (
    <div className="w-full max-w-[1600px] mx-auto flex flex-col gap-6 pb-16 min-w-0">
      {/* ── 1. Executive Greeting & Primary Actions ── */}
      <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {greeting}, {resolvedName}
            </h1>
            <span className="px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-secondary/80 border border-border text-muted-foreground tabular-nums">
              {companyName} &bull; {currentUserRole} &bull; {fiscalContext}
            </span>
          </div>

          <div className="text-xs text-muted-foreground mt-1.5 flex items-center gap-2.5 flex-wrap">
            <span>{dateFormatted}</span>
            <span aria-hidden="true">&bull;</span>
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded-md px-1.5 py-0.5 -mx-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Click to refresh ledger data"
            >
              <RefreshCw
                size={12}
                aria-hidden="true"
                className={isRefreshing ? "animate-spin text-primary" : "text-success"}
              />
              <span className="font-mono text-success">Synced {syncRelativeTime}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => router.push("/quotations/new")}
            className="cursor-pointer"
          >
            <Plus size={15} className="text-primary" aria-hidden="true" />
            <span>New Quotation</span>
          </Button>
          <Button
            type="button"
            variant="default"
            size="lg"
            onClick={() => router.push("/invoices/new")}
            className="cursor-pointer"
          >
            <Plus size={15} aria-hidden="true" />
            <span>New Invoice</span>
          </Button>
        </div>
      </header>

      {/* ── API Sync Error Alert ── */}
      {statsError && (
        <div
          role="alert"
          className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>
              Unable to synchronize real-time ledger metrics from the backend API gateway.
              Showing cached values if available.
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="border-destructive/40 text-destructive hover:bg-destructive/15 shrink-0 cursor-pointer"
          >
            Retry Connection
          </Button>
        </div>
      )}

      {/* ── 2. 4 Financial KPI Cards ── */}
      <section
        aria-label="Key financial performance indicators"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {statsLoading && !liveStats
          ? Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)
          : executiveKPIs.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <button
                  key={kpi.label}
                  type="button"
                  onClick={() => router.push(kpi.href)}
                  className="group text-left bg-card border border-border rounded-xl p-5 shadow-xs flex flex-col justify-between transition-colors hover:border-primary/40 hover:bg-secondary/25 cursor-pointer min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {kpi.label}
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-secondary/70 border border-border flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors shrink-0">
                        <Icon size={14} aria-hidden="true" />
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-2 flex-wrap mb-1">
                      <span className="text-2xl sm:text-[1.65rem] font-bold tracking-tight text-foreground tabular-nums font-mono">
                        {kpi.valueDisplay}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border shrink-0 ${badgeToneClasses[kpi.badgeTone]}`}
                      >
                        {kpi.badge}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate mb-3">
                      {kpi.subnote}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-border/60">
                    {kpi.type === "sparkline" ? (
                      <MiniRevenueSparkline values={trendValues} />
                    ) : (
                      <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden my-2.5">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${kpi.barTone}`}
                          style={{
                            width: `${Math.max(kpi.progressPct > 0 ? 6 : 0, kpi.progressPct)}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
      </section>

      {/* ── 3. Main Asymmetric Bento Workspace (8 / 4 Split) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full min-w-0">
        {/* Left Column (8 cols): Cash Flow Chart + Wide Sales & Quotation Ledger */}
        <div className="xl:col-span-8 flex flex-col gap-6 min-w-0">
          <CashFlowTrajectoryCard
            trends={liveStats?.monthly_trends}
            isLoading={statsLoading && !liveStats}
          />

          {/* Verified Sales & Quotation Records Table */}
          <section
            aria-label="Verified sales and quotation records"
            className="bg-card border border-border rounded-xl overflow-hidden shadow-xs min-w-0"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-border bg-secondary/35">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-foreground tracking-tight">
                  Verified Sales &amp; Quotation Records
                </h2>
                <p className="text-xs text-muted-foreground truncate">
                  Live synchronized entries &bull; Reference, Party, Type, Status &amp; Amount
                </p>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                <div
                  role="group"
                  aria-label="Filter transaction records"
                  className="inline-flex bg-secondary/80 p-1 rounded-lg border border-border"
                >
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "invoice", label: "Invoices" },
                      { id: "quotation", label: "Quotations" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={ledgerFilter === tab.id}
                      onClick={() => setLedgerFilter(tab.id)}
                      className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        ledgerFilter === tab.id
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => router.push("/invoices")}
                  className="text-xs text-primary font-semibold hover:underline inline-flex items-center gap-1 min-h-[36px] px-2 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>View All</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              {invoicesLoading && statsLoading && !liveStats ? (
                <TableSkeleton rows={5} cols={6} />
              ) : filteredTransactions.length > 0 ? (
                <table className="data-table w-full text-left">
                  <thead>
                    <tr>
                      <th className="px-3.5 py-3">Reference #</th>
                      <th className="px-3.5 py-3">Customer &amp; City</th>
                      <th className="px-3 py-3 hidden md:table-cell">Doc Type</th>
                      <th className="px-3 py-3 hidden sm:table-cell">Date</th>
                      <th className="px-3 py-3 text-center">Status</th>
                      <th className="px-3.5 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs">
                    {filteredTransactions.map((tx) => {
                      const initial = (tx.account || "C")[0].toUpperCase();
                      const mappedStatus = mapTxStatus(tx.status);
                      return (
                        <tr
                          key={tx.id}
                          onClick={() => router.push(tx.href)}
                          className="cursor-pointer group min-h-[48px]"
                        >
                          <td className="px-3.5 py-3.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                router.push(tx.href);
                              }}
                              className="font-mono text-primary font-semibold hover:underline text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                            >
                              {tx.ref}
                            </button>
                          </td>

                          <td className="px-3.5 py-3.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center text-xs font-semibold shrink-0"
                                aria-hidden="true"
                              >
                                {initial}
                              </div>
                              <div className="min-w-0">
                                <span className="font-medium text-foreground max-w-[165px] truncate block">
                                  {tx.account}
                                </span>
                                <span className="text-[11px] text-muted-foreground block truncate">
                                  {tx.city}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-3.5 hidden md:table-cell whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-secondary border border-border text-muted-foreground">
                              {tx.type}
                            </span>
                          </td>

                          <td className="px-3 py-3.5 hidden sm:table-cell whitespace-nowrap text-muted-foreground font-mono text-[11px] tabular-nums">
                            {tx.date}
                          </td>

                          <td className="px-3 py-3.5 text-center whitespace-nowrap">
                            <StatusBadge
                              status={mappedStatus.label}
                              variant={mappedStatus.variant}
                            />
                          </td>

                          <td className="px-3.5 py-3.5 text-right whitespace-nowrap font-mono tabular-nums text-foreground font-semibold text-xs">
                            {formatINRCurrency(tx.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <EmptyState
                  nested
                  title={
                    ledgerFilter === "all"
                      ? "No transactions recorded yet"
                      : `No ${ledgerFilter}s recorded yet`
                  }
                  description="Create a quotation or tax invoice to track live commercial activity here."
                  action={
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        router.push(
                          ledgerFilter === "invoice"
                            ? "/invoices/new"
                            : "/quotations/new"
                        )
                      }
                      className="cursor-pointer"
                    >
                      <Plus size={14} aria-hidden="true" />
                      <span>
                        {ledgerFilter === "invoice"
                          ? "Create Invoice"
                          : "Create Quotation"}
                      </span>
                    </Button>
                  }
                />
              )}
            </div>
          </section>
        </div>

        {/* Right Column (4 cols): Statutory GST & Treasury + Quick Workflows + Top Clients + Business Health */}
        <aside className="xl:col-span-4 flex flex-col gap-6 min-w-0">
          {/* Card 1: Statutory GST Position & Treasury */}
          <section
            aria-label="Statutory GST position and treasury"
            className="bg-card border border-border rounded-xl p-5 shadow-xs flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck size={16} className="text-primary shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-bold text-foreground tracking-tight truncate">
                  Statutory GST &amp; Treasury
                </h2>
              </div>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-secondary border border-border text-muted-foreground shrink-0">
                GSTR-3B
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Output GST Collected</span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatCompactINR(taxSummary.out)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Input ITC Credit (Est.)</span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {formatCompactINR(taxSummary.itc)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70">
                <span className="font-semibold text-foreground">Net GST Payable</span>
                <span className="font-mono font-bold tabular-nums text-foreground text-sm">
                  {formatCompactINR(taxSummary.net)}
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="text-muted-foreground">ITC Utilization</span>
                <span className="font-mono font-semibold text-primary tabular-nums">
                  {taxSummary.offsetPct}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${taxSummary.offsetPct}%` }}
                />
              </div>
            </div>

            {/* Treasury Bank Accounts */}
            <div className="pt-2 space-y-2">
              {treasuryAccounts.map((acc) => (
                <div
                  key={acc.name}
                  className="p-3 rounded-xl bg-secondary/50 border border-border flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center text-primary shrink-0">
                      <Building2 size={14} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-foreground block truncate">
                        {acc.name}
                      </span>
                      <span className="text-[11px] font-mono text-muted-foreground block truncate">
                        IFSC: {acc.ifsc}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold font-mono tabular-nums text-foreground block">
                      {formatCompactINR(acc.amount)}
                    </span>
                    <span
                      className={`text-[10px] font-mono ${
                        acc.ok ? "text-success" : "text-warning"
                      }`}
                    >
                      {acc.trend}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Card 2: Quick Workflows (Compact 2x3 Dock) */}
          <section
            aria-label="Quick workflows"
            className="bg-card border border-border rounded-xl p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2 className="text-sm font-bold text-foreground tracking-tight">
                Quick Workflows
              </h2>
              <span className="text-[11px] font-medium text-primary">
                Instant Actions
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3 gap-2.5">
              {QUICK_WORKFLOWS.map((qa) => (
                <button
                  key={qa.label}
                  type="button"
                  onClick={() => router.push(qa.path)}
                  className="group flex flex-col items-center justify-center text-center gap-2 p-3 rounded-xl bg-secondary/45 hover:bg-secondary border border-border hover:border-primary/40 transition-colors min-h-[76px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
                    <qa.Icon size={15} strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <span className="text-[11px] font-semibold text-foreground leading-tight line-clamp-2">
                    {qa.label}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Card 3: Top Client Revenue Concentration */}
          <section
            aria-label="Top client revenue concentration"
            className="bg-card border border-border rounded-xl p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-border">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-foreground tracking-tight truncate">
                  Top Client Revenue
                </h2>
                <p className="text-[11px] text-muted-foreground truncate">
                  {liveStats?.kpis?.total_clients ?? 0} Accounts &bull;{" "}
                  {liveStats?.kpis?.total_products ?? 0} Master Items
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push("/accounts")}
                className="text-xs text-primary font-semibold hover:underline min-h-[36px] px-1.5 flex items-center shrink-0 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                All Accounts
              </button>
            </div>

            {topClientDistribution.length > 0 ? (
              <div className="flex flex-col gap-3.5">
                {topClientDistribution.map((cl: { name: string; value: number; pct: number }) => (
                  <div key={cl.name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground truncate">
                        {cl.name}
                      </span>
                      <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                        <span className="text-muted-foreground text-[11px]">
                          {cl.pct}%
                        </span>
                        <span className="font-bold text-foreground">
                          {formatCompactINR(cl.value)}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${cl.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                nested
                icon={<Users className="size-8" aria-hidden="true" />}
                title="No client billing share yet"
                description="Top customer revenue shares will calculate automatically."
              />
            )}
          </section>

          {/* Card 4: Business Health Score (Compact Master Rating) */}
          <MasterRatingPanel
            stats={masterStats ?? liveStats?.kpis}
            salesData={{ quotations: liveStats?.recent_quotations ?? [] }}
            compact
            title="Business Health Score"
          />
        </aside>
      </div>
    </div>
  );
}
