"use client";
/**
 * Analytics — full BI + Master Rating page.
 * Real data from /api/analytics/* + /api/dashboard
 * Star ratings across 100+ factors via MasterRatingPanel.
 */
import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3, TrendingUp, TrendingDown, Users, IndianRupee,
  Target, Clock, CheckCircle2, AlertTriangle, RefreshCw,
  Award, ArrowUpRight, ArrowDownRight, Layers
} from "lucide-react";
import { StarRating } from "@/components/StarRating";
import { FormRatingBadge } from "@/components/FormRatingBadge";
import { MasterRatingPanel } from "@/components/MasterRatingPanel";
import { computeMasterRating } from "@/lib/masterRating";
import api from "@/api/client";

// ── Helpers ──────────────────────────────────────────────────────────────────

const fmt = (v: number) =>
  `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const fmtC = (v: number) => {
  const a = Math.abs(v || 0);
  if (a >= 10000000) return `₹${(a / 10000000).toFixed(2)} Cr`;
  if (a >= 100000) return `₹${(a / 100000).toFixed(2)} L`;
  if (a >= 1000) return `₹${(a / 1000).toFixed(1)} K`;
  return `₹${a.toFixed(0)}`;
};

// ── Mini bar chart (native CSS, no lib) ────────────────────────────────────

function MiniBarChart({
  data,
  valueKey = "value",
  labelKey = "name",
  color = "emerald",
}: {
  data: any[];
  valueKey?: string;
  labelKey?: string;
  color?: string;
}) {
  const max = Math.max(...data.map((d) => Number(d[valueKey] || 0)), 1);
  const COLOR = {
    emerald: "bg-emerald-500",
    sky: "bg-sky-500",
    violet: "bg-violet-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
  }[color] ?? "bg-primary";

  return (
    <div className="flex items-end gap-1.5 h-24 w-full">
      {data.map((d, i) => {
        const pct = (Number(d[valueKey] || 0) / max) * 100;
        return (
          <div key={i} className="flex flex-col items-center gap-1 flex-1 min-w-0 h-full justify-end">
            <div
              className={`w-full rounded-t ${COLOR} opacity-80 hover:opacity-100 transition-all duration-500`}
              style={{ height: `${Math.max(4, pct)}%` }}
              title={`${d[labelKey]}: ${fmtC(Number(d[valueKey]))}`}
            />
            <span className="text-[9px] text-white/40 truncate w-full text-center">{d[labelKey]}</span>
          </div>
        );
      })}
    </div>
  );
}

// ── KPI Mini Card ─────────────────────────────────────────────────────────

function KpiMini({
  label,
  value,
  change,
  up,
  stars,
  icon: Icon,
}: {
  label: string;
  value: string;
  change?: string;
  up?: boolean;
  stars?: number;
  icon: any;
}) {
  return (
    <div className="bg-[#15151F] border border-white/[0.08] rounded-xl p-4 hover:border-white/[0.14] transition-colors">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-white/50 uppercase tracking-wider">{label}</span>
        <div className="p-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-white/50">
          <Icon size={14} />
        </div>
      </div>
      <div className="text-xl font-bold font-mono text-white tabular-nums mb-1">{value}</div>
      <div className="flex items-center justify-between gap-2">
        {change && (
          <span className={`text-[11px] flex items-center gap-1 ${up ? "text-emerald-400" : "text-rose-400"}`}>
            {up ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
            {change}
          </span>
        )}
        {stars != null && <StarRating value={stars} size={12} showLabel={false} />}
      </div>
    </div>
  );
}

// ── Aged Receivables visualization ──────────────────────────────────────────

function AgedReceivablesRow({ row }: { row: any }) {
  const total = (row.current || 0) + (row.days_31_60 || 0) + (row.days_61_90 || 0) + (row.days_90_plus || 0);
  if (!total) return null;
  return (
    <div className="py-3 border-b border-white/[0.05] last:border-0">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-white/90 truncate">{row.customer_name}</span>
        <span className="text-xs font-mono text-white/60 tabular-nums">{fmt(total)}</span>
      </div>
      <div className="flex gap-0.5 h-2 rounded-full overflow-hidden">
        {row.current > 0 && (
          <div className="bg-emerald-500 rounded-l" style={{ width: `${(row.current / total) * 100}%` }} title={`Current: ${fmt(row.current)}`} />
        )}
        {row.days_31_60 > 0 && (
          <div className="bg-amber-500" style={{ width: `${(row.days_31_60 / total) * 100}%` }} title={`31-60d: ${fmt(row.days_31_60)}`} />
        )}
        {row.days_61_90 > 0 && (
          <div className="bg-orange-500" style={{ width: `${(row.days_61_90 / total) * 100}%` }} title={`61-90d: ${fmt(row.days_61_90)}`} />
        )}
        {row.days_90_plus > 0 && (
          <div className="bg-rose-500 rounded-r" style={{ width: `${(row.days_90_plus / total) * 100}%` }} title={`90+d: ${fmt(row.days_90_plus)}`} />
        )}
      </div>
      <div className="flex gap-3 mt-1">
        {[
          { label: "Current", v: row.current, cls: "text-emerald-400" },
          { label: "31-60d", v: row.days_31_60, cls: "text-amber-400" },
          { label: "61-90d", v: row.days_61_90, cls: "text-orange-400" },
          { label: "90+d",  v: row.days_90_plus, cls: "text-rose-400" },
        ].filter(x => x.v > 0).map(x => (
          <span key={x.label} className={`text-[10px] font-mono ${x.cls}`}>
            {x.label}: {fmtC(x.v)}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function AnalyticsPage() {
  const [refreshing, setRefreshing] = useState(false);

  const { data: dashStats, refetch: refetchDash, isLoading: dashLoading } = useQuery({
    queryKey: ["analyticsPageDashStats"],
    queryFn: () => api.getStats().catch(() => null),
    staleTime: 60000,
    refetchInterval: 60000,
  });

  const { data: masterStats, refetch: refetchMaster } = useQuery({
    queryKey: ["analyticsMasterRating"],
    queryFn: () => api.getMasterRating().catch(() => null),
    staleTime: 60000,
  });

  const { data: topCustomers = [], refetch: refetchCust } = useQuery({
    queryKey: ["analyticsTopCustomers"],
    queryFn: () => api.getTopCustomers().catch(() => []),
    staleTime: 60000,
  });

  const { data: agedReceivables = [], refetch: refetchAged, isLoading: agedLoading } = useQuery({
    queryKey: ["analyticsAgedReceivables"],
    queryFn: () => api.getAgedReceivables().catch(() => []),
    staleTime: 60000,
  });

  const { data: revenueTrend = [], refetch: refetchTrend } = useQuery({
    queryKey: ["analyticsRevenueTrend"],
    queryFn: () => api.getRevenueTrend(7).catch(() => []),
    staleTime: 60000,
  });

  const mergedStats = useMemo(() => {
    if (masterStats) {
      return {
        ...masterStats,
        kpis: { ...(dashStats?.kpis ?? {}), ...(masterStats.kpis ?? {}) },
      };
    }
    return dashStats?.kpis ?? {};
  }, [dashStats, masterStats]);

  // Build salesData for rating engine
  const salesData = useMemo(() => ({
    quotations: dashStats?.recent_quotations ?? [],
    invoices: [],
    topCustomers,
  }), [dashStats, topCustomers]);

  const masterResult = useMemo(
    () => computeMasterRating(mergedStats, salesData),
    [mergedStats, salesData]
  );

  const monthlyRevData = useMemo(() => {
    const source = revenueTrend.length > 0 ? revenueTrend : (dashStats?.monthly_trends ?? []);
    return source.map((m: any) => ({
      name: m.name,
      value: Number(m.revenue ?? m.value ?? 0),
    }));
  }, [revenueTrend, dashStats]);

  const clientData = useMemo(() => {
    if (topCustomers.length) {
      return topCustomers.slice(0, 6).map((c: any) => ({
        name: (c.customer_name || c.name || "").split(" ").slice(0, 2).join(" "),
        value: c.total_revenue ?? c.revenue ?? 0,
      }));
    }
    return dashStats?.top_clients?.slice(0, 6).map((c: any) => ({
      name: c.name.split(" ").slice(0, 2).join(" "),
      value: c.revenue,
    })) ?? [];
  }, [topCustomers, dashStats]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchDash(), refetchMaster(), refetchCust(), refetchAged(), refetchTrend()]);
    setRefreshing(false);
  };

  const kpis = mergedStats?.kpis ?? mergedStats ?? {};
  const dm = mergedStats?.domain_metrics ?? {};
  const rev = Number(kpis.total_revenue ?? 0);
  const quotes = Number(kpis.total_quotes ?? 0);
  const clients = Number(kpis.total_clients ?? 0);
  const approvedRate = quotes > 0 ? Math.round((Number(kpis.approved_quotes ?? 0) / quotes) * 100) : 0;
  const domainByName = (name: string) => masterResult.domains.find((d) => d.domain === name);
  const finStars = domainByName("Financial Health")?.stars ?? 0;
  const salesStars = domainByName("Sales & CRM")?.stars ?? 0;
  const compStars = domainByName("Compliance & Audit")?.stars ?? 0;
  const custStars = domainByName("Customer Satisfaction")?.stars ?? 0;
  const agedStars = useMemo(() => {
    if (!agedReceivables.length) return quotes > 0 ? 5 : 0;
    const curPct = Number(dm.aged_current_pct ?? 0);
    return Math.round((curPct / 100) * 5 * 2) / 2;
  }, [agedReceivables, dm.aged_current_pct, quotes]);

  return (
    <div className="w-full flex flex-col gap-6 pb-20 animate-fade-in">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <BarChart3 size={22} className="text-primary" />
            Business Analytics
          </h1>
          <p className="text-xs text-white/50 mt-1">
            Real-time KPIs · Master Rating · {masterResult.totalFactors} factors across {masterResult.domains.length} domains
          </p>
        </div>
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <FormRatingBadge context="analytics" stats={mergedStats} />
          <button
            type="button"
            onClick={handleRefresh}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-white/[0.08] bg-[#15151F] hover:bg-white/[0.04] text-xs font-medium text-white/80 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin text-primary" : "text-emerald-400"} />
            Refresh Data
          </button>
        </div>
      </div>

      {/* ── KPI Cards Row ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiMini label="Gross Revenue" value={fmtC(rev)} change={rev > 0 ? `${masterResult.grade} overall health` : "No revenue yet"} up={rev > 0} icon={TrendingUp} stars={finStars} />
        <KpiMini label="Total Quotations" value={String(quotes)} change={`${approvedRate}% approval rate`} up={approvedRate >= 40} icon={Target} stars={salesStars} />
        <KpiMini label="Active Clients" value={String(clients)} change={`${Math.round(Number(dm.repeat_customer_pct ?? 0))}% repeat clients`} up={clients > 0} icon={Users} stars={custStars} />
        <KpiMini label="Outstanding GST" value={fmtC(Number(kpis.total_gst ?? 0))} change={dm.gst_registered ? "GSTIN verified" : "Complete GST profile"} up={Boolean(dm.gst_registered)} icon={IndianRupee} stars={compStars} />
      </div>

      {/* ── Main Grid ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">

        {/* Left: 8 cols */}
        <div className="xl:col-span-8 flex flex-col gap-6">

          {/* Revenue Trend Chart */}
          <div className="bg-[#15151F] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08] bg-[#101018]">
              <div>
                <h2 className="text-sm font-bold text-white">Monthly Revenue Trend</h2>
                <p className="text-xs text-white/50">Live from quotations &amp; invoices database</p>
              </div>
              <StarRating value={finStars} size={14} showLabel />
            </div>
            <div className="p-5">
              {dashLoading ? (
                <div className="h-24 bg-white/[0.03] rounded animate-pulse" />
              ) : monthlyRevData.length === 0 ? (
                <div className="h-24 flex items-center justify-center text-xs text-white/40">
                  No dated transactions yet — create quotations or invoices to plot monthly revenue.
                </div>
              ) : (
                <MiniBarChart data={monthlyRevData} color="emerald" />
              )}
              <div className="flex items-center gap-4 mt-3">
                <span className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                  Revenue
                </span>
                <span className="text-[11px] text-white/40">
                  Total: {fmtC(rev)} · Avg/month: {fmtC(rev / Math.max(monthlyRevData.length, 1))}
                </span>
              </div>
            </div>
          </div>

          {/* Top Customers */}
          <div className="bg-[#15151F] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08] bg-[#101018]">
              <div>
                <h2 className="text-sm font-bold text-white">Top Customers by Revenue</h2>
                <p className="text-xs text-white/50">Live client concentration analysis</p>
              </div>
              <StarRating value={salesStars} size={14} showLabel />
            </div>
            <div className="p-5">
              {clientData.length > 0 ? (
                <MiniBarChart data={clientData} color="sky" />
              ) : (
                <div className="h-24 flex items-center justify-center text-xs text-white/40">
                  No customer revenue recorded yet.
                </div>
              )}
            </div>
            {topCustomers.length > 0 && (
              <div className="overflow-x-auto border-t border-white/[0.05]">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#101018] text-[10px] uppercase tracking-wider text-white/40">
                      <th className="px-4 py-2.5 text-left">#</th>
                      <th className="px-4 py-2.5 text-left">Customer</th>
                      <th className="px-4 py-2.5 text-right">Revenue</th>
                      <th className="px-4 py-2.5 text-center">Invoices</th>
                      <th className="px-4 py-2.5 text-center">Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {topCustomers.slice(0, 8).map((c: any, i: number) => {
                      const cRev = Number(c.total_revenue ?? c.revenue ?? 0);
                      const maxCRev = Number(topCustomers[0]?.total_revenue ?? topCustomers[0]?.revenue ?? 1) || 1;
                      const stars = cRev > 0 ? Math.max(1, Math.min(5, Math.round((cRev / maxCRev) * 5 * 2) / 2)) : 0;
                      return (
                        <tr key={i} className="hover:bg-white/[0.02] transition-colors">
                          <td className="px-4 py-3 text-white/40 font-mono">{i + 1}</td>
                          <td className="px-4 py-3 font-medium text-white/90">{c.customer_name ?? c.name}</td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-400 font-semibold">{fmt(cRev)}</td>
                          <td className="px-4 py-3 text-center text-white/50">{c.invoice_count ?? "—"}</td>
                          <td className="px-4 py-3 text-center">
                            <StarRating value={stars} size={11} showLabel={false} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Aged Receivables */}
          <div className="bg-[#15151F] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08] bg-[#101018]">
              <div>
                <h2 className="text-sm font-bold text-white">Aged Receivables Analysis</h2>
                <p className="text-xs text-white/50">Outstanding dues by aging bucket</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex gap-2 text-[10px]">
                  {[
                    { cls: "bg-emerald-500", label: "Current" },
                    { cls: "bg-amber-500", label: "31-60d" },
                    { cls: "bg-orange-500", label: "61-90d" },
                    { cls: "bg-rose-500", label: "90+d" },
                  ].map(x => (
                    <span key={x.label} className="flex items-center gap-1 text-white/40">
                      <span className={`w-2 h-2 rounded-sm ${x.cls}`} />
                      {x.label}
                    </span>
                  ))}
                </div>
                <StarRating value={agedStars} size={14} showLabel={false} />
              </div>
            </div>
            <div className="px-5 py-3">
              {agedLoading ? (
                <div className="space-y-3">
                  {[1,2,3].map(i => <div key={i} className="h-14 bg-white/[0.03] rounded animate-pulse" />)}
                </div>
              ) : agedReceivables.length === 0 ? (
                <div className="py-10 text-center">
                  <CheckCircle2 size={32} className="mx-auto mb-2 text-emerald-500/40" />
                  <p className="text-sm text-white/50">No outstanding receivables — excellent!</p>
                  <StarRating value={agedStars} size={16} className="justify-center mt-2" />
                </div>
              ) : (
                agedReceivables.map((row: any, i: number) => (
                  <AgedReceivablesRow key={i} row={row} />
                ))
              )}
            </div>
          </div>

        </div>

        {/* Right: 4 cols — Master Rating */}
        <div className="xl:col-span-4 flex flex-col gap-6">

          {/* Master Rating Panel — full */}
          <MasterRatingPanel
            stats={mergedStats}
            salesData={salesData}
            title="Master Business Rating"
          />

          {/* Expense Breakdown */}
          {dashStats?.expense_breakdown?.length > 0 && (
            <div className="bg-[#15151F] border border-white/[0.08] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#101018] flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">OPEX Breakdown</h3>
                <StarRating value={finStars} size={12} showLabel={false} />
              </div>
              <div className="p-4 space-y-3">
                {dashStats.expense_breakdown.map((e: any, i: number) => {
                  const denom = Math.max(1, Number(kpis.total_revenue ?? 0) * 0.58);
                  const pct = Math.round((Number(e.value || 0) / denom) * 100);
                  return (
                    <div key={i}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-white/70">{e.name}</span>
                        <span className="font-mono text-white/60 tabular-nums">{fmtC(e.value)}</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.max(4, Math.min(100, pct))}%`, backgroundColor: e.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Domain Summary */}
          <div className="bg-[#15151F] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] bg-[#101018]">
              <h3 className="text-sm font-bold text-white">Live Domain Summary</h3>
              <p className="text-xs text-white/50 mt-0.5">All {masterResult.domains.length} domains · {masterResult.totalFactors} live factors</p>
            </div>
            <div className="divide-y divide-white/[0.05]">
              {masterResult.domains.map((dom) => {
                const colorCls =
                  dom.score >= 80 ? "text-emerald-400" :
                  dom.score >= 60 ? "text-sky-400" :
                  dom.score >= 40 ? "text-amber-400" : "text-rose-400";
                return (
                  <div key={dom.domain} className="flex items-center justify-between px-4 py-2.5 hover:bg-white/[0.02] transition-colors">
                    <div className="flex items-center gap-2 min-w-0">
                      <Layers size={12} className="text-white/30 shrink-0" />
                      <span className="text-xs text-white/80 truncate">{dom.domain}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StarRating value={dom.stars} size={11} showLabel={false} />
                      <span className={`text-[11px] font-mono tabular-nums ${colorCls}`}>{Math.round(dom.score)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
