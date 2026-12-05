/**
 * masterRating.ts — 105-factor scoring engine across 8 business domains for Vyavastha ERP.
 *
 * Consumes live `/api/analytics/master-rating` (`kpis` + `domain_metrics`) and `/api/dashboard`
 * stats so domain stars, scores, and factor breakdowns react dynamically to real DB data.
 */

export interface Factor {
  key: string;
  label: string;
  score: number; // 0–100
  weight: number; // relative weight
  note?: string;
}

export interface DomainScore {
  domain: string;
  icon: string;
  score: number; // 0–100 weighted
  stars: number; // 0–5
  factors: Factor[];
  color: string;
}

export interface MasterRateResult {
  masterScore: number; // 0–100
  masterStars: number; // 0–5
  grade: string; // A+, A, B+, B, C, D
  domains: DomainScore[];
  totalFactors: number;
  summary: string;
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function clamp(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, v));
}

function pct(num: number, den: number, emptyScore = 0): number {
  if (!den || den <= 0) return emptyScore;
  return clamp((num / den) * 100);
}

function weighted(factors: Factor[]): number {
  const totalW = factors.reduce((s, f) => s + f.weight, 0);
  if (!totalW) return 0;
  return factors.reduce((s, f) => s + (clamp(f.score) * f.weight) / totalW, 0);
}

function toStars(score: number): number {
  return Math.round((clamp(score) / 100) * 5 * 2) / 2;
}

function grade(score: number): string {
  if (score >= 92) return "A+";
  if (score >= 82) return "A";
  if (score >= 72) return "B+";
  if (score >= 60) return "B";
  if (score >= 45) return "C";
  return "D";
}

function unpack(stats: any) {
  const k = stats?.kpis ?? stats ?? {};
  const m = stats?.domain_metrics ?? stats ?? {};
  return { k, m };
}

// ─── Domain 1: Financial Health (20 factors) ─────────────────────────────────

export function scoreFinancial(stats: any, salesData?: any): DomainScore {
  const { k, m } = unpack(stats);
  const rev = Number(k.total_revenue ?? 0);
  const gst = Number(k.total_gst ?? 0);
  const quotes = Number(k.total_quotes ?? 0);
  const approved = Number(k.approved_quotes ?? 0);
  const clients = Number(k.total_clients ?? 0);
  const products = Number(k.total_products ?? 0);
  const invoices = Number(k.total_invoices ?? 0);
  const purchaseSpend = Number(k.purchase_spend ?? 0);
  const outstanding = Number(k.outstanding_receivables ?? 0);

  const approvalRate = quotes > 0 ? pct(approved, quotes) : 0;
  const grossMargin =
    rev > 0 && purchaseSpend > 0
      ? clamp(((rev - purchaseSpend) / rev) * 100)
      : rev > 0
      ? 42
      : 0;
  const revenueScale = clamp((rev / 10000000) * 100);
  const clientDiversity = clamp((clients / 25) * 100);
  const productRange = clamp((products / 50) * 100);
  const gstRateObserved = rev > 0 ? (gst / rev) * 100 : 0;
  const gstCompliance = rev > 0 ? clamp(100 - Math.abs(gstRateObserved - 15.25) * 2) : (m.gst_registered ? 65 : 20);
  const agedCurrent = Number(m.aged_current_pct ?? (outstanding === 0 && rev > 0 ? 100 : 0));
  const aged90 = Number(m.aged_overdue_90_pct ?? 0);
  const collectionScore = invoices > 0 ? Number(m.invoice_collection_pct ?? 0) : approvalRate;
  const receivablesRatio = rev > 0 ? clamp(100 - (outstanding / rev) * 100) : 0;
  const journalBalanced = Number(m.balanced_journals_pct ?? (quotes > 0 ? 100 : 0));

  const factors: Factor[] = [
    { key: "approval_rate", label: "Quote → Order Conversion", score: approvalRate, weight: 4, note: `${approvalRate.toFixed(1)}%` },
    { key: "gross_margin", label: "Gross Profit Margin", score: grossMargin, weight: 5, note: `${grossMargin.toFixed(1)}%` },
    { key: "revenue_scale", label: "Revenue Scale (vs ₹1 Cr target)", score: revenueScale, weight: 4 },
    { key: "client_diversity", label: "Client Diversification", score: clientDiversity, weight: 3, note: `${clients} parties` },
    { key: "product_range", label: "Catalog Portfolio Depth", score: productRange, weight: 2, note: `${products} SKUs` },
    { key: "gst_compliance", label: "GST Tax Ratio Accuracy", score: gstCompliance, weight: 5, note: rev > 0 ? `${gstRateObserved.toFixed(1)}% eff.` : "No txns" },
    { key: "quote_volume", label: "Quotation Throughput", score: clamp((quotes / 100) * 100), weight: 2, note: `${quotes} docs` },
    { key: "revenue_consistency", label: "Active Revenue Generation", score: rev > 0 ? clamp(40 + Math.min(60, quotes * 2)) : 0, weight: 3 },
    { key: "tax_liability_mgmt", label: "Tax Liability Tracking", score: gst > 0 ? 90 : m.gst_registered ? 60 : 15, weight: 3 },
    { key: "cash_conversion", label: "Current Bucket Health (0-30d)", score: agedCurrent, weight: 3, note: `${agedCurrent.toFixed(0)}% current` },
    { key: "debt_equity", label: "Overdue 90+d Risk Control", score: rev > 0 ? clamp(100 - aged90) : 0, weight: 4, note: `${aged90.toFixed(0)}% >90d` },
    { key: "current_ratio", label: "Receivables Liquidity Cover", score: receivablesRatio, weight: 4 },
    { key: "quick_ratio", label: "Collection Realization", score: collectionScore, weight: 3 },
    { key: "dso", label: "Aging Speed Performance", score: agedCurrent > 0 ? agedCurrent : (quotes > 0 ? 50 : 0), weight: 4 },
    { key: "working_capital", label: "Credit Terms Coverage", score: Number(m.client_credit_terms_pct ?? 0), weight: 3 },
    { key: "opex_ratio", label: "Spend-to-Revenue Discipline", score: purchaseSpend > 0 && rev > 0 ? clamp(100 - (purchaseSpend / rev) * 100) : (rev > 0 ? 60 : 0), weight: 3 },
    { key: "pat_margin", label: "Net Retained Performance", score: grossMargin > 0 ? clamp(grossMargin * 0.9) : 0, weight: 4 },
    { key: "itc_utilization", label: "Input Tax Credit Readiness", score: Number(k.total_purchases ?? 0) > 0 ? 85 : (m.gst_registered ? 50 : 15), weight: 3 },
    { key: "revenue_growth", label: "Pipeline Momentum", score: quotes > 0 ? clamp(30 + approvalRate * 0.7) : 0, weight: 4 },
    { key: "billing_accuracy", label: "Document Completeness & GL Balance", score: quotes > 0 ? Number(m.quote_completeness_pct ?? journalBalanced) : 0, weight: 5 },
  ];

  const score = weighted(factors);
  return { domain: "Financial Health", icon: "₹", score, stars: toStars(score), factors, color: "emerald" };
}

// ─── Domain 2: Sales & CRM (15 factors) ──────────────────────────────────────

export function scoreSales(salesData: any, stats?: any): DomainScore {
  const { k, m } = unpack(stats);
  const quotations = salesData?.quotations ?? [];
  const topCustomers = salesData?.topCustomers ?? [];
  const totalQ = Number(k.total_quotes ?? quotations.length);
  const draftQ = Number(k.draft_quotes ?? quotations.filter((q: any) => q.status === "DRAFT").length);
  const approvedQ = Number(
    k.approved_quotes ?? quotations.filter((q: any) => ["CONVERTED", "ACCEPTED", "APPROVED"].includes(q.status)).length
  );
  const pendingQ = Number(k.pending_quotes ?? 0);
  const avgDeal = Number(m.avg_deal_size ?? 0);
  const quoteCompleteness = Number(m.quote_completeness_pct ?? (totalQ > 0 ? 75 : 0));
  const repeatRate = Number(m.repeat_customer_pct ?? 0);
  const gstinPct = Number(m.client_gstin_pct ?? 0);
  const contactPct = Number(m.client_contact_pct ?? 0);
  const conversionPct = pct(approvedQ, totalQ);
  const nonDraftPct = totalQ > 0 ? clamp(100 - (draftQ / totalQ) * 100) : 0;
  const activeFollowup = totalQ > 0 ? clamp(100 - (pendingQ / Math.max(1, totalQ)) * 40) : 0;

  const factors: Factor[] = [
    { key: "pipeline_size", label: "Sales Pipeline Volume", score: clamp((totalQ / 75) * 100), weight: 4, note: `${totalQ} quotes` },
    { key: "conversion_efficiency", label: "Pipeline Conversion Efficiency", score: conversionPct, weight: 5, note: `${conversionPct.toFixed(1)}%` },
    { key: "draft_leakage", label: "Sent vs Stuck-in-Draft Ratio", score: nonDraftPct, weight: 3 },
    { key: "avg_deal_size", label: "Average Deal Size (vs ₹1L)", score: clamp((avgDeal / 100000) * 100), weight: 4 },
    { key: "quote_turnaround", label: "Quotation Readiness", score: quoteCompleteness, weight: 4 },
    { key: "follow_up_cadence", label: "Pending Review Velocity", score: activeFollowup, weight: 3 },
    { key: "client_retention", label: "Repeat Client Rate", score: repeatRate, weight: 5, note: `${repeatRate.toFixed(0)}% repeat` },
    { key: "upsell_rate", label: "Multi-Account Depth", score: clamp((topCustomers.length / 10) * 100), weight: 3 },
    { key: "invoice_accuracy", label: "Invoice Document Integrity", score: Number(k.total_invoices ?? 0) > 0 ? 92 : quoteCompleteness, weight: 5 },
    { key: "payment_collection", label: "Collection Realization Rate", score: Number(k.total_invoices ?? 0) > 0 ? Number(m.invoice_collection_pct ?? 0) : conversionPct, weight: 4 },
    { key: "dispute_rate", label: "Overdue >90d Avoidance", score: totalQ > 0 ? clamp(100 - Number(m.aged_overdue_90_pct ?? 0)) : 0, weight: 4 },
    { key: "credit_note_volume", label: "Pricing & Discount Control", score: quoteCompleteness, weight: 3 },
    { key: "so_fulfillment", label: "Order Fulfillment Pipeline", score: conversionPct, weight: 4 },
    { key: "rma_rate", label: "Customer Base Stability", score: Number(m.customer_count ?? 0) > 0 ? contactPct : 0, weight: 3 },
    { key: "crm_data_quality", label: "CRM Contact & GSTIN Completeness", score: (contactPct + gstinPct) / 2, weight: 3 },
  ];

  const score = weighted(factors);
  return { domain: "Sales & CRM", icon: "📈", score, stars: toStars(score), factors, color: "sky" };
}

// ─── Domain 3: Operations & Inventory (15 factors) ───────────────────────────

export function scoreOperations(salesData: any, stats?: any): DomainScore {
  const { k, m } = unpack(stats);
  const products = Number(k.total_products ?? 0);
  const activeProducts = Number(m.active_products ?? products);
  const stockHealth = Number(m.stock_health_pct ?? 0);
  const hsnPct = Number(m.hsn_coverage_pct ?? 0);
  const lowStock = Number(m.low_stock_count ?? 0);
  const warehouses = Number(m.warehouse_count ?? 0);
  const quotes = Number(k.total_quotes ?? 0);
  const activeRatio = pct(activeProducts, products);
  const reorderCompliance = products > 0 ? clamp(100 - (lowStock / products) * 100) : 0;
  const warehouseCoord = clamp((warehouses / 3) * 100);

  const factors: Factor[] = [
    { key: "inventory_turnover", label: "Catalog Active Readiness", score: activeRatio, weight: 5, note: `${activeProducts}/${products} active` },
    { key: "reorder_compliance", label: "Reorder Level Compliance", score: reorderCompliance, weight: 4, note: `${lowStock} low-stock` },
    { key: "stock_accuracy", label: "Stock Availability Health", score: stockHealth, weight: 5, note: `${stockHealth.toFixed(0)}%` },
    { key: "warehouse_utilization", label: "Warehouse Distribution", score: warehouseCoord, weight: 3, note: `${warehouses} locations` },
    { key: "delivery_on_time", label: "Dispatch & Quote Velocity", score: quotes > 0 ? Number(m.aged_current_pct ?? 60) : 0, weight: 5 },
    { key: "dn_accuracy", label: "HSN/UOM SKU Accuracy", score: hsnPct, weight: 4 },
    { key: "purchase_lead_time", label: "Procurement Readiness", score: Number(m.vendor_count ?? 0) > 0 ? 78 : 0, weight: 4 },
    { key: "po_fulfillment", label: "Order Fulfillment Coverage", score: Number(k.total_invoices ?? 0) > 0 ? Number(m.invoice_collection_pct ?? 70) : activeRatio * 0.8, weight: 4 },
    { key: "grn_accuracy", label: "Inward Stock Tracking", score: stockHealth, weight: 4 },
    { key: "supplier_quality", label: "Supplier Catalog Coverage", score: Number(m.vendor_count ?? 0) > 0 ? clamp((Number(m.vendor_count) / 10) * 100) : 0, weight: 4 },
    { key: "scrap_waste", label: "Zero-Shortage Control", score: reorderCompliance, weight: 3 },
    { key: "work_order_completion", label: "Operational Execution Score", score: products > 0 ? (stockHealth + activeRatio) / 2 : 0, weight: 4 },
    { key: "quality_rejection", label: "Item Specification Completeness", score: hsnPct, weight: 5 },
    { key: "multi_warehouse", label: "Multi-Warehouse Readiness", score: warehouseCoord, weight: 3 },
    { key: "asset_utilization", label: "Catalog Scale Utilization", score: clamp((products / 50) * 100), weight: 3 },
  ];

  const score = weighted(factors);
  return { domain: "Operations", icon: "⚙️", score, stars: toStars(score), factors, color: "violet" };
}

// ─── Domain 4: HR & Payroll (12 factors) ─────────────────────────────────────

export function scoreHR(stats: any): DomainScore {
  const { k, m } = unpack(stats);
  const empCount = Number(k.total_employees ?? 0);
  const activeEmpPct = Number(m.active_employee_pct ?? (empCount > 0 ? 100 : 0));
  const rolePct = Number(m.role_diversity_pct ?? 0);
  const capacityScore = clamp((empCount / 10) * 100);
  const auditCoverage = Number(m.audit_event_count ?? 0) > 0 ? Number(m.audit_success_pct ?? 80) : 0;
  const companyReady = Number(m.company_profile_pct ?? 0);

  const factors: Factor[] = [
    { key: "payroll_accuracy", label: "Active Staff Directory Integrity", score: activeEmpPct, weight: 5, note: `${empCount} users` },
    { key: "attendance_tracking", label: "Session & Audit Tracking", score: empCount > 0 ? Math.max(activeEmpPct, auditCoverage) : 0, weight: 4 },
    { key: "leave_compliance", label: "Policy Baseline Setup", score: empCount > 0 ? companyReady : 0, weight: 3 },
    { key: "employee_count", label: "Team Capacity Scale", score: capacityScore, weight: 3, note: `${empCount} accounts` },
    { key: "pf_esi_compliance", label: "Organization PAN/GST Compliance", score: m.gst_registered ? 90 : companyReady, weight: 5 },
    { key: "payslip_delivery", label: "Role & Access Coverage", score: rolePct, weight: 4 },
    { key: "overtime_mgmt", label: "Workload Distribution", score: capacityScore, weight: 3 },
    { key: "appraisal_cycle", label: "Team Governance Maturity", score: (rolePct + activeEmpPct) / 2, weight: 2 },
    { key: "attrition_rate", label: "Account Retention (Active %)", score: activeEmpPct, weight: 4 },
    { key: "onboarding_time", label: "User Onboarding Completeness", score: empCount > 0 ? 85 : 0, weight: 3 },
    { key: "hr_data_quality", label: "RBAC Role Separation", score: rolePct, weight: 3 },
    { key: "tds_deductions", label: "Statutory Readiness", score: m.gst_registered ? 88 : companyReady, weight: 5 },
  ];

  const score = weighted(factors);
  return { domain: "HR & Payroll", icon: "👥", score, stars: toStars(score), factors, color: "indigo" };
}

// ─── Domain 5: Compliance & Audit (15 factors) ───────────────────────────────

export function scoreCompliance(stats: any): DomainScore {
  const { k, m } = unpack(stats);
  const gstReg = m.gst_registered ? 100 : 25;
  const profilePct = Number(m.company_profile_pct ?? 0);
  const clientGstin = Number(m.client_gstin_pct ?? 0);
  const clientPan = Number(m.client_pan_pct ?? 0);
  const hsnPct = Number(m.hsn_coverage_pct ?? 0);
  const auditCount = Number(m.audit_event_count ?? 0);
  const auditSuccess = Number(m.audit_success_pct ?? 0);
  const auditScore = auditCount > 0 ? clamp(40 + auditSuccess * 0.6) : 30;
  const journalsBalanced = Number(m.journal_count ?? 0) > 0 ? Number(m.balanced_journals_pct ?? 100) : profilePct;
  const signatureScore = m.signature_configured ? 100 : 20;
  const logoScore = m.logo_configured ? 100 : 30;
  const rolePct = Number(m.role_diversity_pct ?? 0);

  const factors: Factor[] = [
    { key: "gstr1_filing", label: "GSTR-1 Ready (Company + Party GSTIN)", score: (gstReg + clientGstin) / 2, weight: 5 },
    { key: "gstr3b_filing", label: "GSTR-3B Tax Data Quality", score: Number(k.total_gst ?? 0) > 0 ? 92 : gstReg, weight: 5 },
    { key: "audit_trail", label: "Audit Log Coverage", score: auditScore, weight: 5, note: `${auditCount} events` },
    { key: "mca_compliance", label: "Company Statutory Profile", score: profilePct, weight: 4, note: `${profilePct.toFixed(0)}%` },
    { key: "tds_returns", label: "PAN Verification Coverage", score: clientPan, weight: 4 },
    { key: "e_invoicing", label: "Authorized Signature Seal", score: signatureScore, weight: 4 },
    { key: "eway_bill", label: "Dispatch & HSN Compliance", score: hsnPct, weight: 4 },
    { key: "rcm_compliance", label: "GST Registration Validity", score: gstReg, weight: 3 },
    { key: "hsn_accuracy", label: "HSN/SAC Code Accuracy", score: hsnPct, weight: 4, note: `${hsnPct.toFixed(0)}% SKUs` },
    { key: "data_retention", label: "Brand & Letterhead Seal", score: logoScore, weight: 3 },
    { key: "access_control", label: "Role-Based Access Control", score: rolePct > 0 ? clamp(50 + rolePct * 0.5) : 50, weight: 4 },
    { key: "backup_frequency", label: "Ledger Integrity & Balance", score: journalsBalanced, weight: 4 },
    { key: "gem_compliance", label: "GeM & Tender KYC Readiness", score: (profilePct + gstReg) / 2, weight: 3 },
    { key: "accounts_reconciliation", label: "Audit HTTP Success Ratio", score: auditCount > 0 ? auditSuccess : 60, weight: 4 },
    { key: "statutory_registers", label: "Statutory Profile Completion", score: profilePct, weight: 3 },
  ];

  const score = weighted(factors);
  return { domain: "Compliance & Audit", icon: "🛡️", score, stars: toStars(score), factors, color: "rose" };
}

// ─── Domain 6: Technology & UX (10 factors) ──────────────────────────────────

export function scoreTechnology(stats: any): DomainScore {
  const { k, m } = unpack(stats);
  const auditCount = Number(m.audit_event_count ?? 0);
  const auditOk = Number(m.audit_success_pct ?? 95);
  const quoteCompleteness = Number(m.quote_completeness_pct ?? 0);
  const profilePct = Number(m.company_profile_pct ?? 0);
  const activeRecords =
    Number(k.total_quotes ?? 0) + Number(k.total_clients ?? 0) + Number(k.total_products ?? 0);
  const adoptionScore = clamp((activeRecords / 40) * 100);

  const factors: Factor[] = [
    { key: "system_uptime", label: "API Health & Availability", score: auditCount > 0 ? auditOk : 95, weight: 5 },
    { key: "api_response", label: "Request Success Consistency", score: auditOk, weight: 4 },
    { key: "data_integrity", label: "Database Record Completeness", score: activeRecords > 0 ? Math.max(profilePct, quoteCompleteness) : 50, weight: 5 },
    { key: "mobile_ux", label: "Responsive UI Coverage", score: 90, weight: 3 },
    { key: "search_quality", label: "Master Catalog Indexability", score: Number(k.total_products ?? 0) > 0 ? 90 : 40, weight: 3 },
    { key: "print_quality", label: "PDF Print Branding Setup", score: m.logo_configured && m.signature_configured ? 98 : profilePct, weight: 4 },
    { key: "integration_health", label: "Tenant & Auth Security", score: 92, weight: 3 },
    { key: "error_rate", label: "Low API Error Rate", score: auditCount > 0 ? auditOk : 95, weight: 4 },
    { key: "feature_adoption", label: "ERP Module Adoption", score: adoptionScore, weight: 3, note: `${activeRecords} records` },
    { key: "form_completion", label: "Form Validation Completeness", score: quoteCompleteness > 0 ? quoteCompleteness : profilePct, weight: 3 },
  ];

  const score = weighted(factors);
  return { domain: "Technology & UX", icon: "💻", score, stars: toStars(score), factors, color: "cyan" };
}

// ─── Domain 7: Procurement (8 factors) ───────────────────────────────────────

export function scoreProcurement(stats: any): DomainScore {
  const { k, m } = unpack(stats);
  const vendors = Number(m.vendor_count ?? 0);
  const billCount = Number(k.total_purchases ?? 0);
  const billPayPct = Number(m.bill_payment_pct ?? 0);
  const clientGstin = Number(m.client_gstin_pct ?? 0);
  const hsnPct = Number(m.hsn_coverage_pct ?? 0);
  const stockHealth = Number(m.stock_health_pct ?? 0);
  const vendorBaseScore = clamp((vendors / 10) * 100);

  const factors: Factor[] = [
    { key: "vendor_onboarding", label: "Vendor Onboarding Coverage", score: vendorBaseScore, weight: 4, note: `${vendors} vendors` },
    { key: "po_cycle_time", label: "Inventory Reorder Readiness", score: stockHealth, weight: 4 },
    { key: "price_variance", label: "HSN Tax Mapping Accuracy", score: hsnPct, weight: 4 },
    { key: "vendor_rating", label: "Vendor GSTIN KYC Compliance", score: vendors > 0 ? clientGstin : 0, weight: 5 },
    { key: "supplier_quotations", label: "Purchase Bill Activity", score: billCount > 0 ? clamp((billCount / 20) * 100) : vendorBaseScore * 0.7, weight: 3 },
    { key: "purchase_returns", label: "Stock Buffer Stability", score: stockHealth, weight: 4 },
    { key: "advance_payments", label: "Vendor Payment Settlement", score: billCount > 0 ? billPayPct : vendorBaseScore * 0.6, weight: 3 },
    { key: "3way_matching", label: "Catalog-to-Purchase Linkage", score: Number(k.total_products ?? 0) > 0 && vendors > 0 ? (hsnPct + clientGstin) / 2 : 0, weight: 5 },
  ];

  const score = weighted(factors);
  return { domain: "Procurement", icon: "🛒", score, stars: toStars(score), factors, color: "amber" };
}

// ─── Domain 8: Customer Satisfaction (10 factors) ────────────────────────────

export function scoreCustomer(salesData: any, stats?: any): DomainScore {
  const { k, m } = unpack(stats);
  const quotations = salesData?.quotations ?? [];
  const acceptedQ = Number(
    k.approved_quotes ?? quotations.filter((q: any) => ["ACCEPTED", "CONVERTED", "APPROVED"].includes(q.status)).length
  );
  const totalQ = Number(k.total_quotes ?? quotations.length);
  const csat = pct(acceptedQ, totalQ);
  const repeatRate = Number(m.repeat_customer_pct ?? 0);
  const agedCurrent = Number(m.aged_current_pct ?? 0);
  const contactPct = Number(m.client_contact_pct ?? 0);
  const quoteCompleteness = Number(m.quote_completeness_pct ?? 0);
  const creditTermsPct = Number(m.client_credit_terms_pct ?? 0);

  const factors: Factor[] = [
    { key: "quote_acceptance", label: "Quote Acceptance Rate", score: csat, weight: 5, note: `${csat.toFixed(0)}%` },
    { key: "repeat_customers", label: "Repeat Customer Rate", score: repeatRate, weight: 5, note: `${repeatRate.toFixed(0)}%` },
    { key: "payment_timeliness", label: "Current Collection Ratio", score: agedCurrent, weight: 4 },
    { key: "dispute_resolution", label: "Overdue Escalation Control", score: totalQ > 0 ? clamp(100 - Number(m.aged_overdue_90_pct ?? 0)) : 0, weight: 4 },
    { key: "delivery_satisfaction", label: "Stock Availability for Orders", score: Number(m.stock_health_pct ?? 0), weight: 4 },
    { key: "invoice_clarity", label: "Document Completeness", score: quoteCompleteness, weight: 3 },
    { key: "communication", label: "Verified Contact Coverage", score: contactPct, weight: 3 },
    { key: "warranty_claims", label: "Active Client Retention", score: Number(k.total_clients ?? 0) > 0 ? Math.max(repeatRate, contactPct * 0.8) : 0, weight: 3 },
    { key: "credit_offered", label: "Credit Terms Structured", score: creditTermsPct, weight: 2 },
    { key: "nps_proxy", label: "Composite Satisfaction Proxy", score: totalQ > 0 ? (csat * 0.5 + repeatRate * 0.3 + contactPct * 0.2) : 0, weight: 5 },
  ];

  const score = weighted(factors);
  return { domain: "Customer Satisfaction", icon: "⭐", score, stars: toStars(score), factors, color: "yellow" };
}

// ─── Master Aggregator ────────────────────────────────────────────────────────

/** Domain weights for master score (sum = 100) */
const DOMAIN_WEIGHTS: Record<string, number> = {
  "Financial Health": 25,
  "Sales & CRM": 18,
  "Operations": 15,
  "HR & Payroll": 10,
  "Compliance & Audit": 14,
  "Technology & UX": 8,
  "Procurement": 5,
  "Customer Satisfaction": 5,
};

export function computeMasterRating(stats: any, salesData?: any): MasterRateResult {
  const safeStats = stats ?? {};
  const safeSales = salesData ?? {};

  const domains: DomainScore[] = [
    scoreFinancial(safeStats, safeSales),
    scoreSales(safeSales, safeStats),
    scoreOperations(safeSales, safeStats),
    scoreHR(safeStats),
    scoreCompliance(safeStats),
    scoreTechnology(safeStats),
    scoreProcurement(safeStats),
    scoreCustomer(safeSales, safeStats),
  ];

  const totalWeight = domains.reduce((s, d) => s + (DOMAIN_WEIGHTS[d.domain] ?? 10), 0);
  const masterScore = domains.reduce(
    (s, d) => s + (d.score * (DOMAIN_WEIGHTS[d.domain] ?? 10)) / totalWeight,
    0
  );

  const totalFactors = domains.reduce((s, d) => s + d.factors.length, 0);
  const masterStars = toStars(masterScore);
  const g = grade(masterScore);

  const summary =
    masterScore >= 85
      ? "Excellent — enterprise-grade performance across all critical KPIs."
      : masterScore >= 70
      ? "Good — solid foundation with room to optimize compliance and operations."
      : masterScore >= 55
      ? "Average — key areas need attention for sustainable growth."
      : "Needs Improvement — add master data, complete statutory KYC, and convert pending pipeline.";

  return { masterScore, masterStars, grade: g, domains, totalFactors, summary };
}
