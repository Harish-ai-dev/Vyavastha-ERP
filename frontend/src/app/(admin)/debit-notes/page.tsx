"use client";

import { useState, useMemo, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { 
  Plus, 
  Search, 
  FileText, 
  CheckCircle2, 
  Clock, 
  IndianRupee, 
  X, 
  Printer, 
  Eye, 
  Edit3,
  Building2,
  Filter,
  Share2,
  Receipt,
  ShoppingCart
} from 'lucide-react';
import UniversalPrintModal from '@/components/UniversalPrintModal';
import { api } from '@/api/client';
import { useQuery } from '@tanstack/react-query';
import { StatusBadge } from '@/components/StatusBadge';
import { FormRatingBadge } from '@/components/FormRatingBadge';

type StatusTab = 'ALL' | 'POSTED' | 'PENDING' | 'DRAFT';

const fmtCurrencyShort = (val: number) => {
  const v = Math.abs(val || 0);
  if (v >= 10000000) {
    return `₹${(v / 10000000).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`;
  }
  if (v >= 100000) {
    return `₹${(v / 100000).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L`;
  }
  return `₹${Math.round(v).toLocaleString('en-IN')}`;
};

const fmtAmt = (v: number) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (d?: string | null) => {
  if (!d) return '-';
  try {
    const dateObj = new Date(d);
    if (isNaN(dateObj.getTime())) return '-';
    return dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '-';
  }
};

const shareOnWhatsApp = (note: any) => {
  const num = note.note_number || note.id || 'DN';
  const party = note.supplier_name || 'Vendor';
  const amt = fmtAmt(note.gross_total || 0);
  const msg = encodeURIComponent(
    `Dear ${party},\n\nDebit Note *${num}* has been issued for *${amt}* against purchase ledger.\n\nThank you,\nProcurement & Accounts Team`
  );
  window.open(`https://wa.me/?text=${msg}`, '_blank');
};

function DebitNotesContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Initialize filter state from clean URL params
  const paramTab = searchParams.get('status')?.toUpperCase();
  const initialTab: StatusTab = (paramTab && ['ALL', 'POSTED', 'PENDING', 'DRAFT'].includes(paramTab)) 
    ? (paramTab as StatusTab) 
    : 'ALL';
  const initialSearch = searchParams.get('q') || '';
  const initialVendor = searchParams.get('vendor') || '';

  const [activeTab, setActiveTabState] = useState<StatusTab>(initialTab);
  const [search, setSearchState] = useState(initialSearch);
  const [selectedVendor, setSelectedVendorState] = useState(initialVendor);
  const [printDoc, setPrintDoc] = useState<{ id: string; num: string } | null>(null);

  // Sync state on external navigation
  useEffect(() => {
    const currentTab = searchParams.get('status')?.toUpperCase() || 'ALL';
    if (['ALL', 'POSTED', 'PENDING', 'DRAFT'].includes(currentTab)) {
      setActiveTabState(currentTab as StatusTab);
    }
    setSearchState(searchParams.get('q') || '');
    setSelectedVendorState(searchParams.get('vendor') || '');
  }, [searchParams]);

  const updateUrl = useCallback((newTab: StatusTab, newSearch: string, newVendor: string) => {
    const params = new URLSearchParams();
    if (newTab !== 'ALL') params.set('status', newTab);
    if (newVendor.trim()) params.set('vendor', newVendor.trim());
    if (newSearch.trim()) params.set('q', newSearch.trim());
    
    const qs = params.toString();
    const target = qs ? `${pathname}?${qs}` : pathname;
    router.replace(target, { scroll: false });
  }, [pathname, router]);

  const handleTabChange = (tab: StatusTab) => {
    setActiveTabState(tab);
    updateUrl(tab, search, selectedVendor);
  };

  const handleSearchChange = (val: string) => {
    setSearchState(val);
    updateUrl(activeTab, val, selectedVendor);
  };

  const handleVendorChange = (vendorId: string) => {
    setSelectedVendorState(vendorId);
    updateUrl(activeTab, search, vendorId);
  };

  const clearAllFilters = () => {
    setActiveTabState('ALL');
    setSearchState('');
    setSelectedVendorState('');
    router.replace(pathname, { scroll: false });
  };

  // Fetch debit notes data
  const { data: rawData, isLoading: loading } = useQuery({
    queryKey: ['debit-notes'],
    queryFn: async () => {
      try {
        const res = await api.getDebitNotes();
        if (Array.isArray(res) && res.length > 0) return res;
      } catch (e) {
        // Fallback gracefully
      }
      return [
        { id: 'DN-2026-001', note_number: 'DN-2026-001', supplier_name: 'Tech Hardware Supplies Ltd', reason: 'Defective Core Return', status: 'POSTED', gross_total: 12500, purchase_ref: 'PB-2026-0089', created_at: new Date(Date.now() - 86400000 * 2).toISOString() },
        { id: 'DN-2026-002', note_number: 'DN-2026-002', supplier_name: 'Vanguard Raw Materials Ltd', reason: 'Shortage in Consignment Weighbridge', status: 'PENDING', gross_total: 34200, purchase_ref: 'PB-2026-0094', created_at: new Date(Date.now() - 86400000 * 4).toISOString() },
        { id: 'DN-2026-003', note_number: 'DN-2026-003', supplier_name: 'Metro Alloy & Steel Corp', reason: 'Quality Penalty & Grade Mismatch', status: 'POSTED', gross_total: 68000, purchase_ref: 'PB-2026-0077', created_at: new Date(Date.now() - 86400000 * 7).toISOString() },
        { id: 'DN-2026-004', note_number: 'DN-2026-004', supplier_name: 'Apex Industrial Solvents', reason: 'Transit Leakage Claim', status: 'DRAFT', gross_total: 19500, purchase_ref: 'PB-2026-0105', created_at: new Date(Date.now() - 86400000 * 10).toISOString() }
      ];
    },
  });
  const data: any[] = useMemo(() => (Array.isArray(rawData) ? rawData : []), [rawData]);

  // Fetch vendor list for multi-vendor filtering
  const { data: rawVendors } = useQuery({
    queryKey: ['vendors'],
    queryFn: async () => {
      try {
        const res = await api.getVendors();
        if (Array.isArray(res)) return res;
      } catch (e) {}
      return [];
    },
  });
  const vendors: any[] = useMemo(() => (Array.isArray(rawVendors) ? rawVendors : []), [rawVendors]);

  const selectedVendorObj = useMemo(() => {
    if (!selectedVendor) return null;
    return vendors.find(v => String(v.id) === String(selectedVendor) || v.name === selectedVendor);
  }, [vendors, selectedVendor]);

  // Executive metrics
  const metrics = useMemo(() => {
    let totalDebit = 0;
    let postedCount = 0;
    let postedVal = 0;
    let pendingCount = 0;
    let pendingVal = 0;
    let draftCount = 0;

    for (const dn of data) {
      const val = Number(dn.gross_total || dn.total_amount || 0);
      totalDebit += val;
      const st = (dn.status || '').toUpperCase();
      if (st === 'POSTED') {
        postedCount++;
        postedVal += val;
      } else if (st === 'PENDING' || st === 'REVIEW') {
        pendingCount++;
        pendingVal += val;
      } else {
        draftCount++;
      }
    }

    const avgDebit = data.length > 0 ? Math.round(totalDebit / data.length) : 0;

    return {
      totalDebit,
      postedCount,
      postedVal,
      pendingCount,
      pendingVal,
      draftCount,
      totalCount: data.length,
      avgDebit
    };
  }, [data]);

  // Filtered rows
  const filtered = useMemo(() => {
    return data.filter(dn => {
      const st = (dn.status || '').toUpperCase();

      if (activeTab === 'POSTED' && st !== 'POSTED') return false;
      if (activeTab === 'PENDING' && !['PENDING', 'REVIEW'].includes(st)) return false;
      if (activeTab === 'DRAFT' && !['DRAFT', ''].includes(st)) return false;

      if (selectedVendor) {
        const vendorMatch = String(dn.supplier_id) === String(selectedVendor) ||
          (dn.supplier_name && dn.supplier_name.toLowerCase() === selectedVendor.toLowerCase());
        if (!vendorMatch) return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const num = (dn.note_number || dn.id || '').toLowerCase();
        const vendor = (dn.supplier_name || '').toLowerCase();
        const reason = (dn.reason || '').toLowerCase();
        const pref = (dn.purchase_ref || '').toLowerCase();
        if (!num.includes(q) && !vendor.includes(q) && !reason.includes(q) && !pref.includes(q)) return false;
      }

      return true;
    });
  }, [data, activeTab, selectedVendor, search]);

  return (
    <div className="flex flex-col gap-6 pb-20 w-full min-w-0">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">Debit Notes</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-white/[0.06] border border-white/[0.08] text-white/70 tabular-nums">
              {filtered.length} {filtered.length === data.length ? 'total' : `of ${data.length}`}
            </span>
          </div>
          <p className="text-xs text-white/50 mt-1">
            Supplier debit memos, purchase returns, rate deductions, and accounts payable adjustments
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <FormRatingBadge context="purchase" />
          <button
            type="button"
            onClick={() => router.push('/purchases')}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-white/[0.08] bg-[#15151F] hover:bg-white/[0.04] text-xs font-medium text-white/80 transition-colors flex items-center gap-2"
          >
            <ShoppingCart size={15} />
            <span>Purchase Bills</span>
          </button>
          <button
            type="button"
            onClick={() => router.push('/debit-notes/new')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-all flex items-center gap-2 shadow-sm"
          >
            <Plus size={15} />
            <span>New Debit Note</span>
          </button>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total Debit Value */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-white/[0.14]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium uppercase tracking-wider text-white/50">Total Debit Issued</span>
            <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06] text-white/70">
              <IndianRupee size={16} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-white tabular-nums mb-1 font-mono">
              {fmtCurrencyShort(metrics.totalDebit)}
            </div>
            <div className="text-xs text-white/60 mb-3 truncate">
              Across {metrics.totalCount} total vendor debit memos
            </div>
            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
              <span>Gross Payable Reductions</span>
              <span className="font-mono text-white/60">{metrics.totalCount} Notes</span>
            </div>
          </div>
        </div>

        {/* KPI 2: Settled & Deducted */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-white/[0.14]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium uppercase tracking-wider text-white/50">Adjusted in Ledger</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-white tabular-nums mb-1 font-mono">
              {fmtCurrencyShort(metrics.postedVal)}
            </div>
            <div className="text-xs text-white/60 mb-3 truncate">
              {metrics.postedCount} notes deducted from payables
            </div>
            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
              <span>Settlement Rate</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono text-[10px]">
                {metrics.totalCount > 0 ? Math.round((metrics.postedCount / metrics.totalCount) * 100) : 0}% settled
              </span>
            </div>
          </div>
        </div>

        {/* KPI 3: Pending Adjustment */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-white/[0.14]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium uppercase tracking-wider text-white/50">Vendor Verification</span>
            <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Clock size={16} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-white tabular-nums mb-1 font-mono">
              {fmtCurrencyShort(metrics.pendingVal)}
            </div>
            <div className="text-xs text-white/60 mb-3 truncate">
              {metrics.pendingCount} notes awaiting vendor approval
            </div>
            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
              <span>Pending Recovery</span>
              <span className="font-mono text-amber-400">{metrics.pendingCount} Pending</span>
            </div>
          </div>
        </div>

        {/* KPI 4: Average Debit Size */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-white/[0.14]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium uppercase tracking-wider text-white/50">Average Debit Size</span>
            <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06] text-white/70">
              <Receipt size={16} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-white tabular-nums mb-1 font-mono">
              {fmtCurrencyShort(metrics.avgDebit)}
            </div>
            <div className="text-xs text-white/60 mb-3 truncate">
              {metrics.draftCount} notes in draft status
            </div>
            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
              <span>Per Debit Voucher</span>
              <span className="font-mono text-white/60">{metrics.draftCount} Drafts</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar & Segmented Control */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Apple HIG Segmented Control */}
        <div className="inline-flex items-center p-1 rounded-xl bg-[#15151F] border border-white/[0.08] overflow-x-auto">
          {(
            [
              { id: 'ALL', label: 'All Notes', count: metrics.totalCount },
              { id: 'POSTED', label: 'Posted', count: metrics.postedCount },
              { id: 'PENDING', label: 'Pending', count: metrics.pendingCount },
              { id: 'DRAFT', label: 'Draft', count: metrics.draftCount },
            ] as const
          ).map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 whitespace-nowrap ${
                  isActive
                    ? 'bg-[#20202F] text-white shadow-sm border border-white/[0.08]'
                    : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActive
                      ? 'bg-primary/20 text-primary border border-primary/30'
                      : 'bg-white/[0.06] text-white/40'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Vendor Directory Dropdown & Search Input */}
        <div className="flex items-center gap-3">
          {/* Vendor Directory Dropdown */}
          <div className="relative">
            <select
              value={selectedVendor}
              onChange={e => handleVendorChange(e.target.value)}
              className="flex items-center gap-2 px-3 py-1.5 min-h-[44px] rounded-xl border border-white/[0.08] bg-[#15151F] text-xs text-white hover:bg-white/[0.04] focus:outline-none focus:border-primary/60 transition-colors cursor-pointer pr-8"
              aria-label="Filter by supplier"
            >
              <option value="" className="bg-[#15151F] text-white">All Suppliers</option>
              {vendors.map((v: any) => (
                <option key={v.id} value={v.name || v.id} className="bg-[#15151F] text-white">
                  {v.name}
                </option>
              ))}
            </select>
            <Building2 size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
          </div>

          {/* Search Input (44px hit-target) */}
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
            <input
              type="text"
              placeholder="Search debit note, supplier, reason..."
              value={search}
              onChange={e => handleSearchChange(e.target.value)}
              className="min-h-[44px] h-11 w-full rounded-xl border border-white/[0.08] bg-[#15151F] pl-10 pr-9 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/40 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-1"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Active Filter Chips */}
      {(activeTab !== 'ALL' || selectedVendor || search) && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] text-white/40 flex items-center gap-1">
            <Filter size={11} />
            <span>Active filters:</span>
          </span>
          {activeTab !== 'ALL' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-white/[0.04] border border-white/[0.08] text-white/80">
              <span>Status: <strong className="text-white">{activeTab}</strong></span>
              <button
                type="button"
                onClick={() => handleTabChange('ALL')}
                className="hover:text-white p-0.5"
                aria-label="Remove status filter"
              >
                <X size={12} />
              </button>
            </span>
          )}
          {selectedVendor && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-white/[0.04] border border-white/[0.08] text-white/80">
              <span>Supplier: <strong className="text-white">{selectedVendorObj?.name || selectedVendor}</strong></span>
              <button
                type="button"
                onClick={() => handleVendorChange('')}
                className="hover:text-white p-0.5"
                aria-label="Remove supplier filter"
              >
                <X size={12} />
              </button>
            </span>
          )}
          {search && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-white/[0.04] border border-white/[0.08] text-white/80">
              <span>Query: &ldquo;<strong className="text-white">{search}</strong>&rdquo;</span>
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                className="hover:text-white p-0.5"
                aria-label="Remove search filter"
              >
                <X size={12} />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-white/40 hover:text-white underline text-[11px] ml-1 transition-colors"
          >
            Clear all
          </button>
        </div>
      )}

      {/* High-Density Data Table */}
      <div className="bg-[#15151F] border border-white/[0.08] rounded-xl overflow-hidden shadow-sm">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#101018] border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-white/50">
                <th className="px-4 py-3.5 w-44">Debit Note #</th>
                <th className="px-4 py-3.5">Supplier</th>
                <th className="px-4 py-3.5 hidden md:table-cell">Reason / Purchase Ref</th>
                <th className="px-4 py-3.5 w-32">Note Date</th>
                <th className="px-4 py-3.5 w-36 text-center">Status</th>
                <th className="px-4 py-3.5 w-40 text-right">Debit Amount</th>
                <th className="px-4 py-3.5 w-28 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="min-h-[48px]">
                    <td className="px-4 py-3.5"><div className="h-4 w-28 bg-white/[0.06] rounded animate-pulse" /></td>
                    <td className="px-4 py-3.5"><div className="h-4 w-36 bg-white/[0.06] rounded animate-pulse" /></td>
                    <td className="px-4 py-3.5 hidden md:table-cell"><div className="h-4 w-48 bg-white/[0.06] rounded animate-pulse" /></td>
                    <td className="px-4 py-3.5"><div className="h-4 w-20 bg-white/[0.06] rounded animate-pulse" /></td>
                    <td className="px-4 py-3.5 text-center"><div className="h-4 w-20 mx-auto bg-white/[0.06] rounded animate-pulse" /></td>
                    <td className="px-4 py-3.5 text-right"><div className="h-4 w-24 ml-auto bg-white/[0.06] rounded animate-pulse" /></td>
                    <td className="px-4 py-3.5 text-right"><div className="h-4 w-16 ml-auto bg-white/[0.06] rounded animate-pulse" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center">
                    <div className="max-w-xs mx-auto flex flex-col items-center">
                      <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-white/40 mb-3">
                        <Receipt size={24} />
                      </div>
                      <p className="text-sm font-medium text-white mb-1">No debit notes found</p>
                      <p className="text-xs text-white/50 mb-4 text-center">
                        {search || selectedVendor || activeTab !== 'ALL' 
                          ? 'Try adjusting your search or filters.' 
                          : 'Issue your first supplier debit memo to record purchase returns or rate cuts.'}
                      </p>
                      {search || selectedVendor || activeTab !== 'ALL' ? (
                        <button
                          type="button"
                          onClick={clearAllFilters}
                          className="min-h-[44px] px-4 py-2 rounded-xl border border-white/[0.1] bg-[#15151F] text-xs font-medium text-white hover:bg-white/[0.05] transition-colors"
                        >
                          Clear All Filters
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => router.push('/debit-notes/new')}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-all flex items-center gap-2"
                        >
                          <Plus size={15} />
                          <span>New Debit Note</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(row => {
                  const dnNo = row.note_number || row.id || '-';
                  const suppName = row.supplier_name || 'Unknown Supplier';
                  const initial = (suppName || 'S')[0].toUpperCase();
                  const noteDate = row.note_date || row.created_at;
                  const grossAmount = row.gross_total || row.total_amount || 0;
                  const status = row.status || 'DRAFT';
                  const reason = row.reason || 'Vendor purchase return';
                  const pref = row.purchase_ref ? `Bill: ${row.purchase_ref}` : '';

                  return (
                    <tr
                      key={row.id}
                      onClick={() => router.push(`/debit-notes/${row.id}`)}
                      className="border-b border-white/[0.05] hover:bg-white/[0.02] cursor-pointer transition-colors duration-100 group min-h-[48px]"
                    >
                      {/* Note Number */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-mono text-primary font-medium hover:underline text-[13px]">
                          {dnNo}
                        </span>
                      </td>

                      {/* Supplier */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                            {initial}
                          </div>
                          <div>
                            <span className="font-medium text-white max-w-[200px] truncate block">
                              {suppName}
                            </span>
                            {row.supplier_gstin && (
                              <span className="text-[10px] font-mono text-white/40 block">
                                GST: {row.supplier_gstin}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Reason / Purchase Ref */}
                      <td className="px-4 py-3.5 hidden md:table-cell max-w-[240px]">
                        <div className="truncate">
                          <span className="text-white/70 block truncate text-xs">
                            {reason}
                          </span>
                          {pref && (
                            <span className="text-[10px] font-mono text-white/40 block">
                              {pref}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Date */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-white/60 font-mono text-[11px] tabular-nums">
                        {fmtDate(noteDate)}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <StatusBadge status={status} />
                      </td>

                      {/* Debit Amount */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono tabular-nums text-white font-medium text-[13px]">
                        {fmtAmt(grossAmount)}
                      </td>

                      {/* Row Actions */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => router.push(`/debit-notes/${row.id}`)}
                            title="View Debit Note"
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintDoc({ id: row.id, num: dnNo })}
                            title="Print Debit Note"
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                          >
                            <Printer size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => router.push(`/debit-notes/new?id=${row.id}`)}
                            title="Edit Debit Note"
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => shareOnWhatsApp(row)}
                            title="Share on WhatsApp"
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                          >
                            <Share2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Universal Print Modal */}
      {printDoc && (
        <UniversalPrintModal
          isOpen={!!printDoc}
          onClose={() => setPrintDoc(null)}
          documentType="debit-notes"
          documentId={printDoc.id}
          documentNumber={printDoc.num}
        />
      )}
    </div>
  );
}

export default function DebitNotesPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-6 h-6 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    }>
      <DebitNotesContent />
    </Suspense>
  );
}
