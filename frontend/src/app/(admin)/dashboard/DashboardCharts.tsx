"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { Activity, PieChart as PieIcon, ShieldCheck, Users } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

export interface MonthlyTrendPoint {
  name: string;
  revenue: number;
  expense: number;
  net_profit: number;
}

export interface ExpenseSlice {
  name: string;
  value: number;
  color: string;
}

export interface TopClientDatum {
  name: string;
  revenue: number;
}

export interface TaxSummaryData {
  output_gst: number;
  input_itc: number;
  net_gst_payable: number;
}

export interface DashboardChartsPayload {
  monthly_trends?: MonthlyTrendPoint[];
  expense_breakdown?: ExpenseSlice[];
  top_clients?: TopClientDatum[];
  tax_summary?: TaxSummaryData;
}

interface Props {
  data?: DashboardChartsPayload | null;
  hasRealData?: boolean;
}

interface ChartTooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ChartTooltipEntry[];
  label?: string;
}

export const formatCompactRupee = (v: number): string => {
  const n = Math.abs(Number(v || 0));
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)} L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)} K`;
  return `₹${n.toFixed(0)}`;
};

export const formatFullRupee = (v: number): string =>
  `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const emptySubscribe = () => () => {};

function useClientMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function useReducedMotionPref(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
}

function AreaTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover/95 backdrop-blur-md border border-border text-popover-foreground rounded-xl p-3 shadow-xl text-xs min-w-[170px]">
      <p className="text-muted-foreground font-semibold mb-2">{label}</p>
      <div className="space-y-1.5">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: p.color }}
              />
              <span className="text-muted-foreground truncate">{p.name}</span>
            </div>
            <span className="font-bold font-mono tabular-nums text-foreground shrink-0">
              {formatFullRupee(Number(p.value || 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DonutTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover/95 backdrop-blur-md border border-border text-popover-foreground rounded-xl p-2.5 shadow-xl text-xs">
      <p className="font-semibold text-foreground mb-0.5">{payload[0].name}</p>
      <p className="text-muted-foreground font-mono font-bold tabular-nums">
        {formatFullRupee(Number(payload[0].value || 0))}
      </p>
    </div>
  );
}

const DEFAULT_TRENDS: MonthlyTrendPoint[] = [
  { name: "M-5", revenue: 0, expense: 0, net_profit: 0 },
  { name: "M-4", revenue: 0, expense: 0, net_profit: 0 },
  { name: "M-3", revenue: 0, expense: 0, net_profit: 0 },
  { name: "M-2", revenue: 0, expense: 0, net_profit: 0 },
  { name: "M-1", revenue: 0, expense: 0, net_profit: 0 },
  { name: "Current", revenue: 0, expense: 0, net_profit: 0 },
];

const DEFAULT_EXPENSES: ExpenseSlice[] = [
  { name: "Procurement & COGS", value: 0, color: "#4F8EF7" },
  { name: "Payroll & Salaries", value: 0, color: "#0EA5E9" },
  { name: "Operations & Rent", value: 0, color: "#F5A623" },
  { name: "Taxes & Duties", value: 0, color: "#34C870" },
  { name: "Utilities & Misc", value: 0, color: "#7B7B8E" },
];

const OPEX_PALETTE = ["#4F8EF7", "#0EA5E9", "#F5A623", "#34C870", "#7B7B8E"];

export function CashFlowTrajectoryCard({
  trends,
  isLoading = false,
  className = "",
}: {
  trends?: MonthlyTrendPoint[];
  isLoading?: boolean;
  className?: string;
}) {
  const [viewMode, setViewMode] = useState<"trends" | "margin">("trends");
  const mounted = useClientMounted();
  const reducedMotion = useReducedMotionPref();
  const uid = useId().replace(/:/g, "");

  const monthlyTrends = trends?.length ? trends : DEFAULT_TRENDS;
  const hasAnyValues = monthlyTrends.some((m) => (m.revenue || 0) > 0 || (m.expense || 0) > 0);

  const avgInflow =
    monthlyTrends.reduce((s, m) => s + Number(m.revenue || 0), 0) / monthlyTrends.length;
  const avgOutflow =
    monthlyTrends.reduce((s, m) => s + Number(m.expense || 0), 0) / monthlyTrends.length;
  const avgProfit =
    monthlyTrends.reduce((s, m) => s + Number(m.net_profit || 0), 0) / monthlyTrends.length;

  return (
    <section
      aria-label="Cash flow and turnover trajectory"
      className={`bg-card border border-border rounded-xl p-5 sm:p-6 shadow-xs text-foreground flex flex-col ${className}`}
    >
      {/* Header + Segmented View Mode */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <Activity size={17} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-foreground tracking-tight truncate">
              Cash Flow &amp; Turnover Trajectory
            </h2>
            <p className="text-xs text-muted-foreground truncate">
              6-month trailing sales turnover vs estimated operating outflow (45% baseline)
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Chart metric view"
          className="inline-flex self-start sm:self-auto gap-1 bg-secondary/80 p-1 rounded-lg border border-border shrink-0"
        >
          <button
            type="button"
            aria-pressed={viewMode === "trends"}
            onClick={() => setViewMode("trends")}
            className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              viewMode === "trends"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Inflow vs Outflow
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "margin"}
            onClick={() => setViewMode("margin")}
            className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              viewMode === "margin"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Net Profit
          </button>
        </div>
      </div>

      {/* Inline Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5 bg-secondary/40 border border-border/80 rounded-xl px-4 py-3">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
            Avg Monthly Inflow
          </span>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-primary mt-0.5 block">
            {formatCompactRupee(avgInflow)}
          </span>
        </div>
        <div className="min-w-0 sm:border-l sm:border-border/70 sm:pl-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
            Est. Monthly Outflow
          </span>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground mt-0.5 block">
            {formatCompactRupee(avgOutflow)}
          </span>
        </div>
        <div className="min-w-0 sm:border-l sm:border-border/70 sm:pl-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
            Avg Net Retained
          </span>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5 block">
            {formatCompactRupee(avgProfit)}
          </span>
        </div>
      </div>

      {/* Area Chart Canvas */}
      <div className="w-full h-[225px] min-w-0">
        {isLoading || !mounted ? (
          <Skeleton className="w-full h-full rounded-xl" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {viewMode === "trends" ? (
              <AreaChart
                data={monthlyTrends}
                margin={{ top: 8, right: 16, bottom: 0, left: 4 }}
              >
                <defs>
                  <linearGradient id={`gradRev-${uid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id={`gradExp-${uid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--muted-foreground))" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="hsl(var(--muted-foreground))" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border))"
                  strokeOpacity={0.75}
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  padding={{ left: 10, right: 10 }}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  tickFormatter={formatCompactRupee}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                />
                <Tooltip content={<AreaTooltip />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Turnover Inflow"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2.25}
                  fill={`url(#gradRev-${uid})`}
                  dot={false}
                  activeDot={{ r: 4, fill: "hsl(var(--primary))", strokeWidth: 0 }}
                  isAnimationActive={!reducedMotion}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Est. Operating Outflow"
                  stroke="hsl(var(--muted-foreground))"
                  strokeWidth={1.5}
                  fill={`url(#gradExp-${uid})`}
                  dot={false}
                  activeDot={{ r: 4, fill: "hsl(var(--muted-foreground))", strokeWidth: 0 }}
                  isAnimationActive={!reducedMotion}
                />
              </AreaChart>
            ) : (
              <AreaChart
                data={monthlyTrends}
                margin={{ top: 8, right: 16, bottom: 0, left: 4 }}
              >
                <defs>
                  <linearGradient id={`gradProfit-${uid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--success))" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="hsl(var(--success))" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border))"
                  strokeOpacity={0.75}
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  padding={{ left: 10, right: 10 }}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  tickFormatter={formatCompactRupee}
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                />
                <Tooltip content={<AreaTooltip />} />
                <Area
                  type="monotone"
                  dataKey="net_profit"
                  name="Net Retained Profit"
                  stroke="hsl(var(--success))"
                  strokeWidth={2.25}
                  fill={`url(#gradProfit-${uid})`}
                  dot={false}
                  activeDot={{ r: 4, fill: "hsl(var(--success))", strokeWidth: 0 }}
                  isAnimationActive={!reducedMotion}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        )}
      </div>

      {/* Legend & Accessibility Summary Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-border/70">
        <div className="flex flex-wrap items-center gap-4">
          {viewMode === "trends" ? (
            <>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                <span className="w-2.5 h-2.5 bg-primary rounded-full inline-block" />
                Turnover Inflow
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                <span className="w-2.5 h-2.5 bg-muted-foreground rounded-full inline-block" />
                Est. Operating Outflow
              </span>
            </>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
              <span className="w-2.5 h-2.5 bg-success rounded-full inline-block" />
              Net Retained Profit
            </span>
          )}
        </div>
        {!hasAnyValues && !isLoading && (
          <span className="text-[11px] font-mono text-muted-foreground">
            Awaiting dated quotations to plot monthly trajectory
          </span>
        )}
      </div>
    </section>
  );
}

export function OpexDonutCard({
  expenseBreakdown,
  isLoading = false,
  className = "",
}: {
  expenseBreakdown?: ExpenseSlice[];
  isLoading?: boolean;
  className?: string;
}) {
  const mounted = useClientMounted();
  const reducedMotion = useReducedMotionPref();

  const rawList = expenseBreakdown?.some((e) => e.value > 0)
    ? expenseBreakdown
    : DEFAULT_EXPENSES;

  const slices = rawList.map((item, idx) => ({
    ...item,
    color: OPEX_PALETTE[idx % OPEX_PALETTE.length],
  }));

  const totalOpex = slices.reduce((sum, e) => sum + Number(e.value || 0), 0);

  return (
    <section
      aria-label="Operating cost centers"
      className={`bg-card border border-border rounded-xl p-5 shadow-xs text-foreground flex flex-col ${className}`}
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center text-muted-foreground shrink-0">
          <PieIcon size={15} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-foreground tracking-tight truncate">
            Operating Cost Centers
          </h3>
          <p className="text-xs text-muted-foreground truncate">
            Estimated departmental allocation
          </p>
        </div>
      </div>

      <div className="relative h-[184px] w-full flex items-center justify-center">
        {isLoading || !mounted ? (
          <Skeleton className="w-40 h-40 rounded-full" />
        ) : (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={totalOpex > 0 ? slices : [{ name: "Baseline", value: 1, color: "hsl(var(--muted))" }]}
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={78}
                  dataKey="value"
                  paddingAngle={totalOpex > 0 ? 3 : 0}
                  strokeWidth={0}
                  isAnimationActive={!reducedMotion}
                >
                  {(totalOpex > 0 ? slices : [{ name: "Baseline", value: 1, color: "hsl(var(--muted))" }]).map(
                    (e, i) => (
                      <Cell key={i} fill={e.color} />
                    )
                  )}
                </Pie>
                {totalOpex > 0 && <Tooltip content={<DonutTooltip />} />}
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                Est. OPEX
              </span>
              <span className="text-sm font-bold text-foreground font-mono tabular-nums mt-0.5">
                {formatCompactRupee(totalOpex)}
              </span>
            </div>
          </>
        )}
      </div>

      <div className="flex flex-col gap-2 mt-2">
        {slices.map((e) => {
          const pct = totalOpex > 0 ? Math.round((e.value / totalOpex) * 100) : 0;
          return (
            <div
              key={e.name}
              className="flex items-center justify-between gap-2.5 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: e.color }}
                />
                <span className="text-muted-foreground font-medium truncate">
                  {e.name}
                </span>
              </div>
              <span className="font-bold font-mono tabular-nums text-foreground shrink-0">
                {pct}%
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function DashboardCharts({ data }: Props) {
  const topClients: TopClientDatum[] = data?.top_clients?.length ? data.top_clients : [];
  const taxSummary: TaxSummaryData = data?.tax_summary?.output_gst
    ? data.tax_summary
    : { output_gst: 0, input_itc: 0, net_gst_payable: 0 };

  const maxClientRevenue =
    Math.max(...topClients.map((c) => Number(c.revenue || 0)), 1);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5">
        <CashFlowTrajectoryCard trends={data?.monthly_trends} />
        <OpexDonutCard expenseBreakdown={data?.expense_breakdown} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-card border border-border rounded-xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center text-muted-foreground shrink-0">
              <Users size={15} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground tracking-tight">
                Key Commercial Accounts
              </h3>
              <p className="text-xs text-muted-foreground">
                Highest billing customer accounts this fiscal period
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3.5">
            {topClients.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                No client accounts with recorded revenue yet
              </div>
            ) : (
              topClients.map((c, i) => {
                const pct = Math.round(((c.revenue || 0) / maxClientRevenue) * 100);
                return (
                  <div key={c.name}>
                    <div className="flex justify-between items-center mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] font-bold text-muted-foreground w-4 shrink-0 font-mono">
                          {i + 1}.
                        </span>
                        <span className="text-xs sm:text-[13px] font-semibold text-foreground truncate">
                          {c.name}
                        </span>
                      </div>
                      <span className="text-xs sm:text-[13px] font-bold text-foreground shrink-0 ml-3 font-mono tabular-nums">
                        {formatFullRupee(c.revenue || 0)}
                      </span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center text-muted-foreground shrink-0">
              <ShieldCheck size={15} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground tracking-tight">
                Statutory GST Position
              </h3>
              <p className="text-xs text-muted-foreground">
                GSTR-3B reconciliation and estimated input tax credit balance
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {[
              {
                label: "Output GST Collected (Sales)",
                value: taxSummary.output_gst,
                sub: "Tax collected on outbound taxable invoices",
              },
              {
                label: "Input Tax Credit (Est. ITC Offset)",
                value: taxSummary.input_itc,
                sub: "Estimated eligible ITC from inward purchases",
              },
              {
                label: "Net GST Cash Payable (Due)",
                value: taxSummary.net_gst_payable,
                sub: "Net liability payable via Electronic Cash Ledger",
              },
            ].map(({ label, value, sub }) => (
              <div
                key={label}
                className="border border-border bg-secondary/40 rounded-lg p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-foreground truncate">{label}</div>
                  <div className="text-[11px] text-muted-foreground truncate">{sub}</div>
                </div>
                <span className="text-sm font-bold font-mono tabular-nums text-foreground shrink-0">
                  {formatFullRupee(value || 0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
