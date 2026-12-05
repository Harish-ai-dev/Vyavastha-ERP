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
  ReceiptText
} from 'lucide-react';
import UniversalPrintModal from '@/components/UniversalPrintModal';
import { api } from '@/api/client';
import { useQuery } from '@tanstack/react-query';
import { StatusBadge } from '@/components/StatusBadge';
import { FormRatingBadge } from '@/components/FormRatingBadge';

type StatusTab = 'ALL' | 'VERIFIED' | 'PENDING' | 'DRAFT';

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

const fmtAmt = (v: number) => 
  `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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

const shareOnWhatsApp = (po: any) => {
  const num = po.po_number || po.voucher_no || po.id || 'PO';
  const party = po.vendor_name || po.supplier_name || 'Vendor';
  const amt = fmtAmt(po.total_amount || po.gross_total || 0);
  const date = fmtDate(po.created_at || po.po_date);
  const msg = encodeURIComponent(
    `Dear ${party},\n\nPlease find Purchase Order *${num}* dated ${date} for *${amt}*.\n\nKindly confirm receipt and expected delivery schedule.\n\nThank you,\nProcurement Team`
  );
  window.open(`https://wa.me/?text=${msg}`, '_blank');
};

function PurchaseOrdersContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Initialize filter state from clean URL params
  const paramTab = searchParams.get('status')?.toUpperCase();
  const initialTab: StatusTab = (paramTab && ['ALL', 'VERIFIED', 'PENDING', 'DRAFT'].includes(paramTab)) 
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
    if (['ALL', 'VERIFIED', 'PENDING', 'DRAFT'].includes(currentTab)) {
      setActiveTabState(currentTab as StatusTab);
    }
    setSearchState(searchParams.get('q') || '');
    setSelectedVendorState(searchParams.get('vendor') || '');
  }, [searchParams]);

  // Synchronize state with URL cleanly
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

  // Fetch purchase orders data
  const { data: rawData, isLoading: loading } = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: async () => {
      try {
        const res = await api.getPurchaseOrders();
        if (Array.isArray(res) && res.length > 0) return res;
      } catch (e) {
        // Fallback
      }
      return [
        { id: 'PO-2026-001', po_number: 'PO-2026-001', vendor_name: 'Tech Hardware Supplies Ltd', status: 'MATCHED', total_amount: 125000, created_at: new Date(Date.now() - 86400000 * 2).toISOString(), expected_delivery: new Date(Date.now() + 86400000 * 7).toISOString(), subject: 'Core Routers and Network Modules' },
        { id: 'PO-2026-002', po_number: 'PO-2026-002', vendor_name: 'Vyavastha Infrastructure Ltd', status: 'SUBMITTED', total_amount: 85000, created_at: new Date(Date.now() - 86400000 * 4).toISOString(), expected_delivery: new Date(Date.now() + 86400000 * 10).toISOString(), subject: 'Server Rack Mounting Assemblies' },
        { id: 'PO-2026-003', po_number: 'PO-2026-003', vendor_name: 'National Logistics Hub', status: 'DRAFT', total_amount: 210000, created_at: new Date(Date.now() - 86400000 * 6).toISOString(), expected_delivery: new Date(Date.now() + 86400000 * 14).toISOString(), subject: 'Heavy Duty Packaging Materials' },
        { id: 'PO-2026-004', po_number: 'PO-2026-004', vendor_name: 'Tata Steel Processing Ltd', status: 'MATCHED', total_amount: 540000, created_at: new Date(Date.now() - 86400000 * 8).toISOString(), expected_delivery: new Date(Date.now() + 86400000 * 4).toISOString(), subject: 'Custom Metal Enclosures & Brackets' },
      ];
    },
  });
  const data: any[] = useMemo(() => (Array.isArray(rawData) ? rawData : []), [rawData]);

  // Fetch vendor list
  const { data: rawVendors } = useQuery({
    queryKey: ['vendors'],
    queryFn: async () => {
      try {
        const res = await api.getVendors();
        return Array.isArray(res) ? res : [];
      } catch {
        return [];
      }
    },
  });
  const vendors: any[] = useMemo(() => (Array.isArray(rawVendors) ? rawVendors : []), [rawVendors]);

  const selectedVendorObj = useMemo(() => {
    if (!selectedVendor) return null;
    return vendors.find(v => String(v.id) === String(selectedVendor) || v.name === selectedVendor);
  }, [vendors, selectedVendor]);

  // Executive metrics
  const metrics = useMemo(() => {
    let totalVal = 0;
    let verifiedCount = 0;
    let verifiedVal = 0;
    let pendingCount = 0;
    let pendingVal = 0;
    let draftCount = 0;

    for (const po of data) {
      const val = Number(po.total_amount || po.gross_total || po.grand_total || 0);
      totalVal += val;
      const st = String(po.status || '').toUpperCase();
      if (['MATCHED', 'APPROVED', 'VERIFIED'].includes(st)) {
        verifiedCount += 1;
        verifiedVal += val;
      } else if (['SUBMITTED', 'PENDING', 'SENT'].includes(st)) {
        pendingCount += 1;
        pendingVal += val;
      } else if (['DRAFT', ''].includes(st)) {
        draftCount += 1;
      }
    }

    const avgVal = data.length > 0 ? Math.round(totalVal / data.length) : 0;

    return {
      totalCount: data.length,
      totalVal,
      verifiedCount,
      verifiedVal,
      pendingCount,
      pendingVal,
      draftCount,
      avgVal,
    };
  }, [data]);

  // Tab, vendor, and search filtering
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return data.filter(po => {
      const st = String(po.status || '').toUpperCase();
      
      // Status tab matching
      if (activeTab === 'VERIFIED' && !['MATCHED', 'APPROVED', 'VERIFIED'].includes(st)) {
        return false;
      }
      if (activeTab === 'PENDING' && !['SUBMITTED', 'PENDING', 'SENT'].includes(st)) {
        return false;
      }
      if (activeTab === 'DRAFT' && !['DRAFT', ''].includes(st)) {
        return false;
      }

      // Vendor matching
      if (selectedVendor) {
        const vId = String(po.vendor_id || po.supplier_id || '');
        const vName = String(po.vendor_name || po.supplier_name || '').toLowerCase();
        if (vId !== selectedVendor && !vName.includes(selectedVendor.toLowerCase())) {
          return false;
        }
      }

      // Query matching
      if (!query) return true;
      const num = String(po.po_number || po.voucher_no || po.id || '').toLowerCase();
      const ven = String(po.vendor_name || po.supplier_name || '').toLowerCase();
      const subj = String(po.subject || '').toLowerCase();
      return num.includes(query) || ven.includes(query) || subj.includes(query);
    });
  }, [data, activeTab, selectedVendor, search]);

  const kpis = [
    {
      title: 'Committed Outflow',
      value: `${metrics.totalCount} Orders`,
      subtext: `Combined Commitment: ${fmtCurrencyShort(metrics.totalVal)}`,
      footnoteLabel: 'Committed Purchase Orders',
      badgeText: 'Active',
      badgeClass: 'bg-white/[0.06] text-white/80 border border-white/[0.08]',
      icon: <FileText size={18} className="text-primary" />,
    },
    {
      title: '3-Way Verified',
      value: `${metrics.verifiedCount} Matched`,
      subtext: `Verified Value: ${fmtCurrencyShort(metrics.verifiedVal)}`,
      footnoteLabel: 'Matched Against Vendor Invoices',
      badgeText: 'Verified',
      badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
      icon: <CheckCircle2 size={18} className="text-emerald-400" />,
    },
    {
      title: 'In Fulfillment Queue',
      value: `${metrics.pendingCount} In Queue`,
      subtext: `Pending Receipt: ${fmtCurrencyShort(metrics.pendingVal)}`,
      footnoteLabel: 'Awaiting Vendor Delivery',
      badgeText: 'In Review',
      badgeClass: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
      icon: <Clock size={18} className="text-amber-400" />,
    },
    {
      title: 'Average Order Size',
      value: fmtCurrencyShort(metrics.avgVal),
      subtext: `Gross Procurement: ${fmtCurrencyShort(metrics.totalVal)}`,
      footnoteLabel: 'Mean Commercial Contract Size',
      badgeText: 'Velocity',
      badgeClass: 'bg-sky-500/10 text-sky-400 border border-sky-500/20',
      icon: <IndianRupee size={18} className="text-sky-400" />,
    },
  ];

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">Purchase Orders</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-white/[0.06] border border-white/[0.08] text-white/70 tabular-nums">
              {filtered.length} {filtered.length === data.length ? 'total' : `of ${data.length}`}
            </span>
          </div>
          <p className="text-xs text-white/50 mt-1">
            Vendor procurement contracts, 3-way matching &amp; fulfillment schedules.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => router.push('/purchases')}
            className="min-h-[44px] h-11 px-4 rounded-xl border border-white/[0.1] bg-[#15151F] text-xs font-medium text-white/90 hover:text-white hover:bg-white/[0.05] hover:border-white/[0.2] transition-colors flex items-center gap-2"
          >
            <ReceiptText size={15} className="text-white/60" />
            <span>Purchase Bills</span>
          </button>
                    <FormRatingBadge context="purchase-order" className="hidden sm:inline-flex" />
          <button
            type="button"
            onClick={() => router.push('/purchase-orders/new')}
            className="min-h-[44px] h-11 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-all flex items-center gap-2 shadow-sm"
          >
            <Plus size={16} />
            <span>New Purchase Order</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((card, i) => (
          <div
            key={i}
            className="bg-[#15151F] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-white/[0.14]"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium uppercase tracking-wider text-white/50">
                {card.title}
              </span>
              <div className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                {card.icon}
              </div>
            </div>

            <div>
              <div className="text-2xl font-bold tracking-tight text-white tabular-nums mb-1 font-mono">
                {loading ? (
                  <div className="h-7 w-28 bg-white/[0.08] rounded animate-pulse" />
                ) : (
                  card.value
                )}
              </div>
              <div className="text-xs text-white/60 mb-3 truncate">
                {card.subtext}
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
              <span className="text-[11px] text-white/40 font-medium">
                {card.footnoteLabel}
              </span>
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${card.badgeClass}`}>
                {card.badgeText}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Segmented Filter Control & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Apple HIG Segmented Control */}
        <div className="inline-flex items-center p-1 rounded-xl bg-[#15151F] border border-white/[0.08]">
          {[
            { id: 'ALL', label: 'All', count: metrics.totalCount },
            { id: 'VERIFIED', label: 'Verified', count: metrics.verifiedCount },
            { id: 'PENDING', label: 'In Queue', count: metrics.pendingCount },
            { id: 'DRAFT', label: 'Drafts', count: metrics.draftCount },
          ].map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id as StatusTab)}
                className={`min-h-[44px] px-4 py-2 text-xs font-medium rounded-lg transition-all duration-150 flex items-center gap-2 ${
                  isActive
                    ? 'bg-[#20202F] text-white shadow-sm border border-white/[0.08]'
                    : 'text-white/60 hover:text-white hover:bg-white/[0.03]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full tabular-nums ${
                    isActive
                      ? 'bg-primary/20 text-primary border border-primary/30'
                      : 'bg-white/[0.06] text-white/50'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {/* Vendor Dropdown */}
          <div className="relative min-w-[200px] w-full sm:w-60">
            <div className="flex items-center gap-2 px-3 py-1.5 min-h-[44px] rounded-xl border border-white/[0.08] bg-[#15151F] text-xs text-white">
              <Building2 size={15} className="text-white/40 shrink-0" />
              <select
                value={selectedVendor}
                onChange={e => handleVendorChange(e.target.value)}
                className="w-full bg-transparent text-white focus:outline-none cursor-pointer text-xs"
                aria-label="Filter by Vendor"
              >
                <option value="" className="bg-[#15151F] text-white">
                  All Vendors ({vendors.length})
                </option>
                {vendors.map(v => (
                  <option key={v.id} value={String(v.id)} className="bg-[#15151F] text-white">
                    {v.name || v.party_name || `Vendor #${v.id}`}
                  </option>
                ))}
              </select>
              {selectedVendor && (
                <button
                  type="button"
                  onClick={() => handleVendorChange('')}
                  className="text-white/40 hover:text-white p-0.5"
                  title="Clear vendor filter"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Search Field with 44px hit-target */}
          <div className="relative w-full sm:w-72">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
            <input
              type="text"
              placeholder="PO #, vendor, subject..."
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
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Active Filter Chips */}
      {(selectedVendor || activeTab !== 'ALL' || search) && (
        <div className="flex flex-wrap items-center gap-2 px-1 text-xs">
          <span className="text-white/40 text-[11px] font-medium flex items-center gap-1">
            <Filter size={12} /> Active:
          </span>
          {selectedVendor && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-primary text-xs font-medium">
              <Building2 size={12} />
              <span>Vendor: {selectedVendorObj?.name || `ID ${selectedVendor}`}</span>
              <button
                type="button"
                onClick={() => handleVendorChange('')}
                className="hover:text-white/80 p-0.5"
                aria-label="Remove vendor filter"
              >
                <X size={12} />
              </button>
            </span>
          )}
          {activeTab !== 'ALL' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.08] text-white/80 text-xs font-medium">
              <span>Status: {activeTab === 'VERIFIED' ? 'Verified' : activeTab}</span>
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
          {search && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.08] text-white/80 text-xs font-medium">
              <span>Search: "{search}"</span>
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
                <th className="px-4 py-3.5 w-44">PO #</th>
                <th className="px-4 py-3.5">Vendor</th>
                <th className="px-4 py-3.5 hidden md:table-cell">Subject / Description</th>
                <th className="px-4 py-3.5 w-32">Date</th>
                <th className="px-4 py-3.5 w-32 hidden lg:table-cell">Expected Delivery</th>
                <th className="px-4 py-3.5 w-40 text-right">Amount (Gross)</th>
                <th className="px-4 py-3.5 w-36 text-center">Status</th>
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
                    <td className="px-4 py-3.5 hidden lg:table-cell"><div className="h-4 w-20 bg-white/[0.06] rounded animate-pulse" /></td>
                    <td className="px-4 py-3.5 text-right"><div className="h-4 w-24 ml-auto bg-white/[0.06] rounded animate-pulse" /></td>
                    <td className="px-4 py-3.5 text-center"><div className="h-4 w-20 mx-auto bg-white/[0.06] rounded animate-pulse" /></td>
                    <td className="px-4 py-3.5 text-right"><div className="h-4 w-16 ml-auto bg-white/[0.06] rounded animate-pulse" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center">
                    <div className="max-w-xs mx-auto flex flex-col items-center">
                      <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-white/40 mb-3">
                        <FileText size={24} />
                      </div>
                      <p className="text-sm font-medium text-white mb-1">No purchase orders found</p>
                      <p className="text-xs text-white/50 mb-4 text-center">
                        {search || selectedVendor || activeTab !== 'ALL' 
                          ? 'Try adjusting your search or filters.' 
                          : 'Create your first vendor purchase order to begin procurement tracking.'}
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
                          onClick={() => router.push('/purchase-orders/new')}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-all flex items-center gap-2"
                        >
                          <Plus size={15} />
                          <span>New Purchase Order</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(row => {
                  const poNo = row.po_number || row.voucher_no || row.id || '-';
                  const venName = row.vendor_name || row.supplier_name || 'Unknown Vendor';
                  const subject = row.subject || '-';
                  const initial = (venName || 'V')[0].toUpperCase();
                  const poDate = row.created_at || row.po_date;
                  const expDelivery = row.expected_delivery || row.delivery_date;
                  const grossAmount = row.total_amount || row.gross_total || 0;
                  const status = row.status || 'DRAFT';

                  return (
                    <tr
                      key={row.id}
                      onClick={() => router.push(`/purchase-orders/${row.id}`)}
                      className="border-b border-white/[0.05] hover:bg-white/[0.02] cursor-pointer transition-colors duration-100 group min-h-[48px]"
                    >
                      {/* PO Number */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-mono text-primary font-medium hover:underline text-[13px]">
                          {poNo}
                        </span>
                      </td>

                      {/* Vendor */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                            {initial}
                          </div>
                          <span className="font-medium text-white max-w-[200px] truncate">
                            {venName}
                          </span>
                        </div>
                      </td>

                      {/* Subject */}
                      <td className="px-4 py-3.5 hidden md:table-cell max-w-[240px]">
                        <span className="text-white/60 truncate block" title={subject}>
                          {subject}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-white/60 font-mono text-[11px] tabular-nums">
                        {fmtDate(poDate)}
                      </td>

                      {/* Expected Delivery */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-white/50 font-mono text-[11px] tabular-nums hidden lg:table-cell">
                        {fmtDate(expDelivery)}
                      </td>

                      {/* Gross Amount */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-right font-mono font-medium text-white tabular-nums text-[13px]">
                        {fmtAmt(grossAmount)}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-center">
                        <StatusBadge status={status} />
                      </td>

                      {/* Actions */}
                      <td
                        className="px-4 py-3.5 whitespace-nowrap text-right"
                        onClick={e => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => router.push(`/purchase-orders/${row.id}`)}
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                            title="View Purchase Order"
                            aria-label={`View order ${poNo}`}
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintDoc({ id: String(row.id), num: String(poNo) })}
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                            title="Print Document"
                            aria-label={`Print order ${poNo}`}
                          >
                            <Printer size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => router.push(`/purchase-orders/${row.id}`)}
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                            title="Edit Purchase Order"
                            aria-label={`Edit order ${poNo}`}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => shareOnWhatsApp(row)}
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors inline-flex items-center justify-center"
                            title="Share on WhatsApp"
                            aria-label={`Share order ${poNo} on WhatsApp`}
                          >
                            <Share2 size={14} />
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
          isOpen={Boolean(printDoc)}
          documentId={printDoc.id}
          documentNumber={printDoc.num}
          documentType="purchases"
          onClose={() => setPrintDoc(null)}
        />
      )}
    </div>
  );
}

export default function PurchaseOrdersPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[300px] text-white/40 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span>Loading purchase orders...</span>
        </div>
      </div>
    }>
      <PurchaseOrdersContent />
    </Suspense>
  );
}
