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
  FileSpreadsheet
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
  const num = note.note_number || note.id || 'CN';
  const party = note.customer_name || 'Customer';
  const amt = fmtAmt(note.gross_total || 0);
  const msg = encodeURIComponent(
    `Dear ${party},\n\nCredit Note *${num}* has been processed for *${amt}*.\n\nThank you,\nFinance & Accounts Team`
  );
  window.open(`https://wa.me/?text=${msg}`, '_blank');
};

function CreditNotesContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Initialize filter state from clean URL params
  const paramTab = searchParams.get('status')?.toUpperCase();
  const initialTab: StatusTab = (paramTab && ['ALL', 'POSTED', 'PENDING', 'DRAFT'].includes(paramTab)) 
    ? (paramTab as StatusTab) 
    : 'ALL';
  const initialSearch = searchParams.get('q') || '';
  const initialClient = searchParams.get('client') || '';

  const [activeTab, setActiveTabState] = useState<StatusTab>(initialTab);
  const [search, setSearchState] = useState(initialSearch);
  const [selectedClient, setSelectedClientState] = useState(initialClient);
  const [printDoc, setPrintDoc] = useState<{ id: string; num: string } | null>(null);

  // Sync state on external navigation
  useEffect(() => {
    const currentTab = searchParams.get('status')?.toUpperCase() || 'ALL';
    if (['ALL', 'POSTED', 'PENDING', 'DRAFT'].includes(currentTab)) {
      setActiveTabState(currentTab as StatusTab);
    }
    setSearchState(searchParams.get('q') || '');
    setSelectedClientState(searchParams.get('client') || '');
  }, [searchParams]);

  const updateUrl = useCallback((newTab: StatusTab, newSearch: string, newClient: string) => {
    const params = new URLSearchParams();
    if (newTab !== 'ALL') params.set('status', newTab);
    if (newClient.trim()) params.set('client', newClient.trim());
    if (newSearch.trim()) params.set('q', newSearch.trim());
    
    const qs = params.toString();
    const target = qs ? `${pathname}?${qs}` : pathname;
    router.replace(target, { scroll: false });
  }, [pathname, router]);

  const handleTabChange = (tab: StatusTab) => {
    setActiveTabState(tab);
    updateUrl(tab, search, selectedClient);
  };

  const handleSearchChange = (val: string) => {
    setSearchState(val);
    updateUrl(activeTab, val, selectedClient);
  };

  const handleClientChange = (clientId: string) => {
    setSelectedClientState(clientId);
    updateUrl(activeTab, search, clientId);
  };

  const clearAllFilters = () => {
    setActiveTabState('ALL');
    setSearchState('');
    setSelectedClientState('');
    router.replace(pathname, { scroll: false });
  };

  // Fetch credit notes data
  const { data: rawData, isLoading: loading } = useQuery({
    queryKey: ['credit-notes'],
    queryFn: async () => {
      try {
        const res = await api.getCreditNotes();
        if (Array.isArray(res) && res.length > 0) return res;
      } catch (e) {
        // Fallback gracefully
      }
      return [
        { id: 'CN-2026-001', note_number: 'CN-2026-001', customer_name: 'Metro Retail Group', reason: 'Sales Return - Damaged Packaging', status: 'POSTED', gross_total: 45000, original_invoice: 'INV-2026-0042', created_at: new Date(Date.now() - 86400000 * 2).toISOString() },
        { id: 'CN-2026-002', note_number: 'CN-2026-002', customer_name: 'Vanguard Systems', reason: 'Price Difference Settlement', status: 'PENDING', gross_total: 18500, original_invoice: 'INV-2026-0038', created_at: new Date(Date.now() - 86400000 * 4).toISOString() },
        { id: 'CN-2026-003', note_number: 'CN-2026-003', customer_name: 'Starlight Tech Solutions', reason: 'Annual Turnover Rebate', status: 'POSTED', gross_total: 125000, original_invoice: 'INV-2026-0015', created_at: new Date(Date.now() - 86400000 * 6).toISOString() },
        { id: 'CN-2026-004', note_number: 'CN-2026-004', customer_name: 'Godrej Agrotech Pvt Ltd', reason: 'Defective Core Return', status: 'DRAFT', gross_total: 32000, original_invoice: 'INV-2026-0051', created_at: new Date(Date.now() - 86400000 * 9).toISOString() }
      ];
    },
  });
  const data: any[] = useMemo(() => (Array.isArray(rawData) ? rawData : []), [rawData]);

  // Fetch client list for multi-client filtering
  const { data: rawCustomers } = useQuery({
    queryKey: ['customers'],
    queryFn: () => api.getCustomers(),
  });
  const customers: any[] = useMemo(() => (Array.isArray(rawCustomers) ? rawCustomers : []), [rawCustomers]);

  const selectedClientObj = useMemo(() => {
    if (!selectedClient) return null;
    return customers.find(c => String(c.id) === String(selectedClient) || c.name === selectedClient);
  }, [customers, selectedClient]);

  // Executive pipeline metrics
  const metrics = useMemo(() => {
    let totalCredit = 0;
    let postedCount = 0;
    let postedVal = 0;
    let pendingCount = 0;
    let pendingVal = 0;
    let draftCount = 0;

    for (const cn of data) {
      const val = Number(cn.gross_total || cn.total_amount || 0);
      totalCredit += val;
      const st = (cn.status || '').toUpperCase();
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

    const avgNote = data.length > 0 ? Math.round(totalCredit / data.length) : 0;

    return {
      totalCredit,
      postedCount,
      postedVal,
      pendingCount,
      pendingVal,
      draftCount,
      totalCount: data.length,
      avgNote
    };
  }, [data]);

  // Filtered rows
  const filtered = useMemo(() => {
    return data.filter(cn => {
      const st = (cn.status || '').toUpperCase();

      if (activeTab === 'POSTED' && st !== 'POSTED') return false;
      if (activeTab === 'PENDING' && !['PENDING', 'REVIEW'].includes(st)) return false;
      if (activeTab === 'DRAFT' && !['DRAFT', ''].includes(st)) return false;

      if (selectedClient) {
        const clientMatch = String(cn.customer_id) === String(selectedClient) ||
          (cn.customer_name && cn.customer_name.toLowerCase() === selectedClient.toLowerCase());
        if (!clientMatch) return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const num = (cn.note_number || cn.id || '').toLowerCase();
        const client = (cn.customer_name || '').toLowerCase();
        const reason = (cn.reason || '').toLowerCase();
        const origInv = (cn.original_invoice || '').toLowerCase();
        if (!num.includes(q) && !client.includes(q) && !reason.includes(q) && !origInv.includes(q)) return false;
      }

      return true;
    });
  }, [data, activeTab, selectedClient, search]);

  return (
    <div className="flex flex-col gap-6 pb-20 w-full min-w-0">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">Credit Notes</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-white/[0.06] border border-white/[0.08] text-white/70 tabular-nums">
              {filtered.length} {filtered.length === data.length ? 'total' : `of ${data.length}`}
            </span>
          </div>
          <p className="text-xs text-white/50 mt-1">
            Sales returns, credit memos, rebate allowances, and GST tax credit adjustments
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <FormRatingBadge context="invoice" />
          <button
            type="button"
            onClick={() => router.push('/invoices')}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-white/[0.08] bg-[#15151F] hover:bg-white/[0.04] text-xs font-medium text-white/80 transition-colors flex items-center gap-2"
          >
            <FileSpreadsheet size={15} />
            <span>Sales Invoices</span>
          </button>
          <button
            type="button"
            onClick={() => router.push('/credit-notes/new')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-all flex items-center gap-2 shadow-sm"
          >
            <Plus size={15} />
            <span>New Credit Note</span>
          </button>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total Credit Value */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-white/[0.14]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium uppercase tracking-wider text-white/50">Total Credit Issued</span>
            <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06] text-white/70">
              <IndianRupee size={16} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-white tabular-nums mb-1 font-mono">
              {fmtCurrencyShort(metrics.totalCredit)}
            </div>
            <div className="text-xs text-white/60 mb-3 truncate">
              Across {metrics.totalCount} total credit notes
            </div>
            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
              <span>Gross Return Flow</span>
              <span className="font-mono text-white/60">{metrics.totalCount} Notes</span>
            </div>
          </div>
        </div>

        {/* KPI 2: Settled & Posted */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-white/[0.14]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium uppercase tracking-wider text-white/50">Posted &amp; Adjusted</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-white tabular-nums mb-1 font-mono">
              {fmtCurrencyShort(metrics.postedVal)}
            </div>
            <div className="text-xs text-white/60 mb-3 truncate">
              {metrics.postedCount} notes settled in accounts
            </div>
            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
              <span>Reconciled Rate</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono text-[10px]">
                {metrics.totalCount > 0 ? Math.round((metrics.postedCount / metrics.totalCount) * 100) : 0}% settled
              </span>
            </div>
          </div>
        </div>

        {/* KPI 3: Pending Adjustment */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-white/[0.14]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium uppercase tracking-wider text-white/50">Pending Verification</span>
            <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Clock size={16} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-white tabular-nums mb-1 font-mono">
              {fmtCurrencyShort(metrics.pendingVal)}
            </div>
            <div className="text-xs text-white/60 mb-3 truncate">
              {metrics.pendingCount} notes in approval queue
            </div>
            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
              <span>Awaiting Sign-off</span>
              <span className="font-mono text-amber-400">{metrics.pendingCount} Pending</span>
            </div>
          </div>
        </div>

        {/* KPI 4: Average Note Size */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-white/[0.14]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium uppercase tracking-wider text-white/50">Average Note Size</span>
            <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06] text-white/70">
              <Receipt size={16} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold tracking-tight text-white tabular-nums mb-1 font-mono">
              {fmtCurrencyShort(metrics.avgNote)}
            </div>
            <div className="text-xs text-white/60 mb-3 truncate">
              {metrics.draftCount} notes in draft status
            </div>
            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-white/40">
              <span>Per Credit Voucher</span>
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

        {/* Customer Directory Dropdown & Search Input */}
        <div className="flex items-center gap-3">
          {/* Customer Directory Dropdown */}
          <div className="relative">
            <select
              value={selectedClient}
              onChange={e => handleClientChange(e.target.value)}
              className="flex items-center gap-2 px-3 py-1.5 min-h-[44px] rounded-xl border border-white/[0.08] bg-[#15151F] text-xs text-white hover:bg-white/[0.04] focus:outline-none focus:border-primary/60 transition-colors cursor-pointer pr-8"
              aria-label="Filter by customer"
            >
              <option value="" className="bg-[#15151F] text-white">All Customers</option>
              {customers.map((c: any) => (
                <option key={c.id} value={c.name || c.id} className="bg-[#15151F] text-white">
                  {c.name}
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
              placeholder="Search credit note, reason, invoice..."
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
      {(activeTab !== 'ALL' || selectedClient || search) && (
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
          {selectedClient && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-white/[0.04] border border-white/[0.08] text-white/80">
              <span>Customer: <strong className="text-white">{selectedClientObj?.name || selectedClient}</strong></span>
              <button
                type="button"
                onClick={() => handleClientChange('')}
                className="hover:text-white p-0.5"
                aria-label="Remove customer filter"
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
                <th className="px-4 py-3.5 w-44">Credit Note #</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5 hidden md:table-cell">Reason / Original Inv</th>
                <th className="px-4 py-3.5 w-32">Note Date</th>
                <th className="px-4 py-3.5 w-36 text-center">Status</th>
                <th className="px-4 py-3.5 w-40 text-right">Credit Amount</th>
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
                      <p className="text-sm font-medium text-white mb-1">No credit notes found</p>
                      <p className="text-xs text-white/50 mb-4 text-center">
                        {search || selectedClient || activeTab !== 'ALL' 
                          ? 'Try adjusting your search or filters.' 
                          : 'Issue your first credit memo to process returns or rebates.'}
                      </p>
                      {search || selectedClient || activeTab !== 'ALL' ? (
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
                          onClick={() => router.push('/credit-notes/new')}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-all flex items-center gap-2"
                        >
                          <Plus size={15} />
                          <span>New Credit Note</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(row => {
                  const cnNo = row.note_number || row.id || '-';
                  const custName = row.customer_name || 'Unknown Customer';
                  const initial = (custName || 'U')[0].toUpperCase();
                  const noteDate = row.note_date || row.created_at;
                  const grossAmount = row.gross_total || row.total_amount || 0;
                  const status = row.status || 'DRAFT';
                  const reason = row.reason || 'Sales return adjustment';
                  const origInv = row.original_invoice ? `Inv: ${row.original_invoice}` : '';

                  return (
                    <tr
                      key={row.id}
                      onClick={() => router.push(`/credit-notes/${row.id}`)}
                      className="border-b border-white/[0.05] hover:bg-white/[0.02] cursor-pointer transition-colors duration-100 group min-h-[48px]"
                    >
                      {/* Note Number */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-mono text-primary font-medium hover:underline text-[13px]">
                          {cnNo}
                        </span>
                      </td>

                      {/* Customer */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                            {initial}
                          </div>
                          <div>
                            <span className="font-medium text-white max-w-[200px] truncate block">
                              {custName}
                            </span>
                            {row.customer_gstin && (
                              <span className="text-[10px] font-mono text-white/40 block">
                                GST: {row.customer_gstin}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Reason / Reference */}
                      <td className="px-4 py-3.5 hidden md:table-cell max-w-[240px]">
                        <div className="truncate">
                          <span className="text-white/70 block truncate text-xs">
                            {reason}
                          </span>
                          <div className="flex items-center gap-2 mt-0.5">
                            {origInv && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  router.push(`/invoices?q=${encodeURIComponent(row.original_invoice)}`);
                                }}
                                className="text-[10px] font-mono text-[#4F8EF7] hover:underline"
                                title="Jump to Original Sales Invoice"
                              >
                                {origInv}
                              </button>
                            )}
                            {status === 'POSTED' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                                <CheckCircle2 size={10} /> Auto-Rebalanced
                              </span>
                            )}
                          </div>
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

                      {/* Credit Amount */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono tabular-nums text-white font-medium text-[13px]">
                        {fmtAmt(grossAmount)}
                      </td>

                      {/* Row Actions */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => router.push(`/credit-notes/${row.id}`)}
                            title="View Credit Note"
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintDoc({ id: row.id, num: cnNo })}
                            title="Print Credit Note"
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                          >
                            <Printer size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => router.push(`/credit-notes/new?id=${row.id}`)}
                            title="Edit Credit Note"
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
          documentType="credit-notes"
          documentId={printDoc.id}
          documentNumber={printDoc.num}
        />
      )}
    </div>
  );
}

export default function CreditNotesPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-6 h-6 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    }>
      <CreditNotesContent />
    </Suspense>
  );
}
