"use client";
/**
 * MasterRatingPanel — embedded analytics panel with star ratings per domain.
 * Used in major list pages and dashboard.
 * Uses semantic theme tokens for Dark & Light mode parity and Lucide vector icons.
 */
import { useState, useMemo, type ElementType } from "react";
import {
  ChevronDown,
  ChevronRight,
  Award,
  TrendingUp,
  Info,
  IndianRupee,
  Settings2,
  Users,
  ShieldCheck,
  Cpu,
  ShoppingBag,
  Star,
} from "lucide-react";
import { StarRating } from "@/components/StarRating";
import { computeMasterRating, type DomainScore, type MasterRateResult } from "@/lib/masterRating";

const DOMAIN_COLORS: Record<string, string> = {
  emerald: "bg-emerald-500",
  sky: "bg-sky-500",
  violet: "bg-primary",
  indigo: "bg-primary",
  rose: "bg-rose-500",
  cyan: "bg-sky-500",
  amber: "bg-amber-500",
  yellow: "bg-amber-500",
};

const DOMAIN_ICONS: Record<string, ElementType> = {
  "Financial Health": IndianRupee,
  "Sales & CRM": TrendingUp,
  "Operations": Settings2,
  "HR & Payroll": Users,
  "Compliance & Audit": ShieldCheck,
  "Technology & UX": Cpu,
  "Procurement": ShoppingBag,
  "Customer Satisfaction": Star,
};

const GRADE_STYLE: Record<string, string> = {
  "A+": "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  "A":  "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/20",
  "B+": "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30",
  "B":  "bg-sky-500/10 text-sky-600 dark:text-sky-300 border-sky-500/20",
  "C":  "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  "D":  "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
};

interface Props {
  stats?: object | null;
  salesData?: object | null;
  /** Show only specific domains */
  domains?: string[];
  /** Compact mode for sidebar/forms */
  compact?: boolean;
  /** Title override */
  title?: string;
  className?: string;
}

function ScoreBar({ score, color }: { score: number; color: string }) {
  return (
    <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
      <div
        className={`h-full rounded-full ${DOMAIN_COLORS[color] ?? "bg-primary"} transition-all duration-700`}
        style={{ width: `${Math.max(2, score)}%` }}
      />
    </div>
  );
}

function DomainRow({ domain, compact }: { domain: DomainScore; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const DomainIcon = DOMAIN_ICONS[domain.domain] ?? Award;

  return (
    <div className="border-b border-border/70 last:border-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[44px] flex items-center gap-3 px-4 py-3 hover:bg-muted/40 transition-colors text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="w-7 h-7 rounded-lg bg-secondary/70 border border-border flex items-center justify-center text-muted-foreground shrink-0">
          <DomainIcon size={14} strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-semibold text-foreground truncate">{domain.domain}</span>
            <div className="flex items-center gap-2 shrink-0">
              <StarRating value={domain.stars} size={12} showLabel={false} />
              <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                {domain.score.toFixed(0)}/100
              </span>
            </div>
          </div>
          <ScoreBar score={domain.score} color={domain.color} />
        </div>
        {!compact && (
          <span className="text-muted-foreground group-hover:text-foreground transition-colors shrink-0">
            {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
          </span>
        )}
      </button>

      {open && !compact && (
        <div className="px-4 pb-3 space-y-1.5 bg-muted/20">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2 ml-10">
            {domain.factors.length} Factors
          </p>
          {domain.factors.map((f) => (
            <div key={f.key} className="flex items-center gap-2 ml-10">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] text-muted-foreground truncate">{f.label}</span>
                  <span className="text-[11px] font-mono text-muted-foreground tabular-nums shrink-0">
                    {f.score.toFixed(0)}
                    {f.note ? ` · ${f.note}` : ""}
                  </span>
                </div>
                <div className="w-full h-1 rounded-full bg-muted mt-1 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${DOMAIN_COLORS[domain.color] ?? "bg-primary"} opacity-75`}
                    style={{ width: `${Math.max(2, f.score)}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MasterRatingPanel({
  stats,
  salesData,
  domains: filterDomains,
  compact = false,
  title = "Master Business Rating",
  className = "",
}: Props) {
  const result: MasterRateResult = useMemo(
    () => computeMasterRating(stats, salesData),
    [stats, salesData]
  );

  const visibleDomains = filterDomains
    ? result.domains.filter((d) => filterDomains.includes(d.domain))
    : result.domains;

  const gradeStyle = GRADE_STYLE[result.grade] ?? GRADE_STYLE["B"];

  if (compact) {
    return (
      <div className={`bg-card border border-border rounded-xl p-5 shadow-xs ${className}`}>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 dark:text-amber-400 shrink-0">
              <Award size={16} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">{title}</span>
              <span className="text-[11px] text-muted-foreground block">
                {result.totalFactors} live KPIs
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-sm font-bold font-mono text-foreground tabular-nums">
              {result.masterScore.toFixed(0)}
              <span className="text-[11px] font-normal text-muted-foreground">/100</span>
            </span>
            <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold font-mono border ${gradeStyle}`}>
              {result.grade}
            </span>
          </div>
        </div>

        <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden mb-3">
          <div
            className="h-full rounded-full bg-primary transition-all duration-700"
            style={{ width: `${Math.max(4, result.masterScore)}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <StarRating value={result.masterStars} size={16} showLabel />
          <span className="text-[11px] text-muted-foreground font-mono">
            {result.domains.length} domains
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-card border border-border rounded-xl overflow-hidden shadow-xs ${className}`}>
      {/* Header */}
      <div className="px-5 py-4 border-b border-border bg-secondary/40">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Award size={16} className="text-amber-500 dark:text-amber-400" aria-hidden="true" />
              <h3 className="text-sm font-bold text-foreground">{title}</h3>
            </div>
            <p className="text-xs text-muted-foreground">{result.summary}</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className={`px-2.5 py-1 rounded-lg text-sm font-bold border ${gradeStyle}`}>
              {result.grade}
            </span>
            <div className="text-right">
              <div className="text-xl font-bold font-mono text-foreground tabular-nums">
                {result.masterScore.toFixed(1)}
              </div>
              <div className="text-[10px] text-muted-foreground">/ 100</div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-4 flex-wrap">
          <StarRating value={result.masterStars} size={20} showLabel />
          <span className="text-[11px] text-muted-foreground">
            {result.totalFactors} factors across {result.domains.length} domains
          </span>
        </div>

        {/* Master score bar */}
        <div className="mt-3 w-full h-2 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-1000"
            style={{ width: `${result.masterScore}%` }}
          />
        </div>
      </div>

      {/* Domain rows */}
      <div>
        {visibleDomains.map((d) => (
          <DomainRow key={d.domain} domain={d} compact={compact} />
        ))}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-border bg-secondary/30 flex items-center gap-1.5">
        <Info size={11} className="text-muted-foreground" aria-hidden="true" />
        <span className="text-[10px] text-muted-foreground">
          Scores computed from live ERP data · Refreshes every 60s · Weighted across {result.totalFactors} KPIs
        </span>
        <TrendingUp size={11} className="text-emerald-500 dark:text-emerald-400 ml-auto" aria-hidden="true" />
      </div>
    </div>
  );
}
