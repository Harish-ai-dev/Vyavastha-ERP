"use client";
/**
 * FormRatingBadge — compact star rating shown in any form header.
 * Shows domain-specific score for that form context.
 * E.g. Invoice form → Billing/Financial rating
 *     Quotation form → Sales CRM rating
 *     HR form → HR & Payroll rating
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { StarRating } from "@/components/StarRating";
import { computeMasterRating } from "@/lib/masterRating";
import { api, getAuthToken } from "@/api/client";
import { Award } from "lucide-react";

const DOMAIN_MAP: Record<string, string> = {
  // Form context → Domain name
  analytics:          "Technology & UX",
  invoice:            "Financial Health",
  quotation:        "Sales & CRM",
  "sales-order":    "Sales & CRM",
  purchase:         "Procurement",
  "purchase-order": "Procurement",
  "purchase-receipt": "Procurement",
  "delivery-note":  "Operations",
  employee:         "HR & Payroll",
  payroll:          "HR & Payroll",
  attendance:       "HR & Payroll",
  "work-order":     "Operations",
  item:             "Operations",
  asset:            "Operations",
  stock:            "Operations",
  "stock-entry":    "Operations",
  account:          "Financial Health",
  ledger:           "Financial Health",
  "group-ledger":   "Financial Health",
  cheque:           "Financial Health",
  payable:          "Financial Health",
  receivable:       "Financial Health",
  payment:          "Financial Health",
  voucher:          "Compliance & Audit",
  "audit-log":      "Compliance & Audit",
  tender:           "Compliance & Audit",
  gem:              "Compliance & Audit",
  lead:             "Customer Satisfaction",
  opportunity:      "Customer Satisfaction",
  rma:              "Customer Satisfaction",
  settings:         "Technology & UX",
  database:         "Technology & UX",
  "document-maker": "Operations",
  "smart-picker":   "Technology & UX",
  "financial-reports": "Financial Health",
  project:          "Operations",
  warehouse:        "Operations",
  master:           "Compliance & Audit",
};

interface Props {
  /** Form context key — maps to a domain */
  context: string;
  stats?: any;
  className?: string;
}

export function FormRatingBadge({ context, stats, className = "" }: Props) {
  const domainName = DOMAIN_MAP[context] ?? "Financial Health";
  const hasToken = typeof window !== "undefined" && Boolean(getAuthToken());

  const { data: liveMaster } = useQuery({
    queryKey: ["analyticsMasterRating"],
    queryFn: () => api.getMasterRating().catch(() => null),
    enabled: !stats && hasToken,
    staleTime: 120000,
    retry: false,
  });

  const domain = useMemo(() => {
    const result = computeMasterRating(stats ?? liveMaster ?? {});
    return result.domains.find((d) => d.domain === domainName) ?? result.domains[0];
  }, [stats, liveMaster, domainName]);

  if (!domain) return null;

  const gradientClass =
    domain.score >= 85 ? "from-emerald-500/10 to-emerald-500/5 border-emerald-500/20" :
    domain.score >= 70 ? "from-sky-500/10 to-sky-500/5 border-sky-500/20" :
    domain.score >= 55 ? "from-amber-500/10 to-amber-500/5 border-amber-500/20" :
    "from-rose-500/10 to-rose-500/5 border-rose-500/20";

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gradient-to-r border ${gradientClass} ${className}`}
      title={`${domainName}: ${domain.score.toFixed(0)}/100 across ${domain.factors.length} factors`}
    >
      <Award size={13} className="text-amber-400 shrink-0" />
      <StarRating value={domain.stars} size={13} showLabel={false} />
      <span className="text-[11px] font-mono text-white/60 tabular-nums">
        {domain.score.toFixed(0)}/100
      </span>
      <span className="text-[10px] text-white/30 hidden sm:inline">
        {domain.domain}
      </span>
    </div>
  );
}
