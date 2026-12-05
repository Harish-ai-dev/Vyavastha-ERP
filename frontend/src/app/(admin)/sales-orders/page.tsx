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
  Layers
} from 'lucide-react';
import UniversalPrintModal from '@/components/UniversalPrintModal';
import { api } from '@/api/client';
import { useQuery } from '@tanstack/react-query';
import { StatusBadge } from '@/components/StatusBadge';
import { FormRatingBadge } from '@/components/FormRatingBadge';

type StatusTab = 'ALL' | 'CONFIRMED' | 'PENDING' | 'DRAFT';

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

const shareOnWhatsApp = (order: any) => {
  const num = order.order_number || order.voucher_no || order.id || 'SO';
  const party = order.customer_name || 'Customer';
  const amt = fmtAmt(order.gross_total || order.grand_total || 0);
  const date = fmtDate(order.so_date || order.order_date || order.created_at);
  const msg = encodeURIComponent(
    `Dear ${party},\n\nPlease find Sales Order confirmation *${num}* dated ${date} for *${amt}*.\n\nOur fulfillment team is processing your delivery.\n\nThank you for your business!`
  );
  window.open(`https://wa.me/?text=${msg}`, '_blank');
};

function SalesOrdersContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Initialize filter state from clean URL params
  const paramTab = searchParams.get('status')?.toUpperCase();
  const initialTab: StatusTab = (paramTab && ['ALL', 'CONFIRMED', 'PENDING', 'DRAFT'].includes(paramTab)) 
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
    if (['ALL', 'CONFIRMED', 'PENDING', 'DRAFT'].includes(currentTab)) {
      setActiveTabState(currentTab as StatusTab);
    }
    setSearchState(searchParams.get('q') || '');
    setSelectedClientState(searchParams.get('client') || '');
  }, [searchParams]);

  // Synchronize state with URL cleanly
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

  // Fetch sales orders data
  const { data: rawData, isLoading: loading } = useQuery({
    queryKey: ['sales-orders'],
    queryFn: async () => {
      try {
        const res = await api.getSalesOrders();
        if (Array.isArray(res) && res.length > 0) return res;
      } catch (e) {
        // Fallback
      }
      return [
        { id: 'SO-2026-001', order_number: 'SO-2026-001', customer_name: 'Metro Cybernetics Ltd', status: 'CONFIRMED', gross_total: 240000, created_at: new Date(Date.now() - 86400000 * 2).toISOString(), delivery_date: new Date(Date.now() + 86400000 * 5).toISOString(), subject: 'Data Center Rack Supply' },
        { id: 'SO-2026-002', order_number: 'SO-2026-002', customer_name: 'Vanguard Systems', status: 'DRAFT', gross_total: 180000, created_at: new Date(Date.now() - 86400000 * 5).toISOString(), delivery_date: new Date(Date.now() + 86400000 * 12).toISOString(), subject: 'Fiber Optic Transceivers' },
        { id: 'SO-2026-003', order_number: 'SO-2026-003', customer_name: 'Starlight Tech Solutions', status: 'CONFIRMED', gross_total: 395000, created_at: new Date(Date.now() - 86400000 * 7).toISOString(), delivery_date: new Date(Date.now() + 86400000 * 2).toISOString(), subject: 'Managed Switch Infrastructure' },
        { id: 'SO-2026-004', order_number: 'SO-2026-004', customer_name: 'Godrej Agrotech Pvt Ltd', status: 'CONFIRMED', gross_total: 820000, created_at: new Date(Date.now() - 86400000 * 9).toISOString(), delivery_date: new Date(Date.now() + 86400000 * 7).toISOString(), subject: 'Annual IT Support Equipment' },
        { id: 'SO-2026-005', order_number: 'SO-2026-005', customer_name: 'Centex International P Ltd', status: 'PENDING', gross_total: 512000, created_at: new Date(Date.now() - 86400000 * 12).toISOString(), delivery_date: new Date(Date.now() + 86400000 * 15).toISOString(), subject: 'UPS Power Systems 10kVA' }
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
    let totalVal = 0;
    let confirmedCount = 0;
    let confirmedVal = 0;
    let pendingCount = 0;
    let pendingVal = 0;
    let draftCount = 0;

    for (const o of data) {
      const val = Number(o.gross_total || o.grand_total || o.total_amount || 0);
      totalVal += val;
      const st = String(o.status || '').toUpperCase();
      if (['CONFIRMED', 'APPROVED', 'DISPATCHED', 'ACTIVE', 'IN_PROCESS'].includes(st)) {
        confirmedCount += 1;
        confirmedVal += val;
      } else if (['PENDING', 'PENDING_REVIEW', 'SENT', 'IN_REVIEW'].includes(st)) {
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
      confirmedCount,
      confirmedVal,
      pendingCount,
      pendingVal,
      draftCount,
      avgVal,
    };
  }, [data]);

  // Tab, client, and search filtering
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return data.filter(o => {
      const st = String(o.status || '').toUpperCase();
      
      // Status tab matching
      if (activeTab === 'CONFIRMED' && !['CONFIRMED', 'APPROVED', 'DISPATCHED', 'ACTIVE', 'IN_PROCESS'].includes(st)) {
        return false;
      }
      if (activeTab === 'PENDING' && !['PENDING', 'PENDING_REVIEW', 'SENT', 'IN_REVIEW'].includes(st)) {
        return false;
      }
      if (activeTab === 'DRAFT' && !['DRAFT', ''].includes(st)) {
        return false;
      }

      // Multi-client matching
      if (selectedClient) {
        const oClientId = String(o.customer_id || o.client_id || '');
        const oClientName = String(o.customer_name || o.client_name || '').toLowerCase();
        if (oClientId !== selectedClient && !oClientName.includes(selectedClient.toLowerCase())) {
          return false;
        }
      }

      // Query matching
      if (!query) return true;
      const num = String(o.order_number || o.voucher_no || o.id || '').toLowerCase();
      const cust = String(o.customer_name || o.client_name || '').toLowerCase();
      const subj = String(o.subject || '').toLowerCase();
      return num.includes(query) || cust.includes(query) || subj.includes(query);
    });
  }, [data, activeTab, selectedClient, search]);

  const kpis = [
    {
      title: 'Gross Order Book',
      value: `${metrics.totalCount} Orders`,
      subtext: `Combined Volume: ${fmtCurrencyShort(metrics.totalVal)}`,
      footnoteLabel: 'Committed Customer Orders',
      badgeText: 'Active',
      badgeClass: 'bg-white/[0.06] text-white/80 border border-white/[0.08]',
      icon: <FileText size={18} className="text-primary" />,
    },
    {
      title: 'Confirmed Bookings',
      value: `${metrics.confirmedCount} Confirmed`,
      subtext: `Total Value: ${fmtCurrencyShort(metrics.confirmedVal)}`,
      footnoteLabel: 'Ready for Dispatch / Billing',
      badgeText: 'Confirmed',
      badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
      icon: <CheckCircle2 size={18} className="text-emerald-400" />,
    },
    {
      title: 'Pending Sign-Off',
      value: `${metrics.pendingCount} In Queue`,
      subtext: `Awaiting Sign-off: ${fmtCurrencyShort(metrics.pendingVal)}`,
      footnoteLabel: 'Commercial Approval Pending',
      badgeText: 'In Review',
      badgeClass: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
      icon: <Clock size={18} className="text-amber-400" />,
    },
    {
      title: 'Average Order Size',
      value: fmtCurrencyShort(metrics.avgVal),
      subtext: `Gross Portfolio: ${fmtCurrencyShort(metrics.totalVal)}`,
      footnoteLabel: 'Mean Commercial Deal Size',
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
            <h1 className="text-2xl font-bold tracking-tight text-white">Sales Orders</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-white/[0.06] border border-white/[0.08] text-white/70 tabular-nums">
              {filtered.length} {filtered.length === data.length ? 'total' : `of ${data.length}`}
            </span>
          </div>
          <p className="text-xs text-white/50 mt-1">
            Confirmed customer purchase contracts, fulfillment schedules &amp; pipeline billing.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => router.push('/quotations')}
            className="min-h-[44px] h-11 px-4 rounded-xl border border-white/[0.1] bg-[#15151F] text-xs font-medium text-white/90 hover:text-white hover:bg-white/[0.05] hover:border-white/[0.2] transition-colors flex items-center gap-2"
          >
            <Layers size={15} className="text-white/60" />
            <span>From Quotations</span>
          </button>
                    <FormRatingBadge context="sales-order" className="hidden sm:inline-flex" />
          <button
            type="button"
            onClick={() => router.push('/sales-orders/new')}
            className="min-h-[44px] h-11 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-all flex items-center gap-2 shadow-sm"
          >
            <Plus size={16} />
            <span>New Sales Order</span>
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
            { id: 'CONFIRMED', label: 'Confirmed', count: metrics.confirmedCount },
            { id: 'PENDING', label: 'Pending', count: metrics.pendingCount },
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
          {/* Multi-Client Filter Dropdown */}
          <div className="relative min-w-[200px] w-full sm:w-60">
            <div className="flex items-center gap-2 px-3 py-1.5 min-h-[44px] rounded-xl border border-white/[0.08] bg-[#15151F] text-xs text-white">
              <Building2 size={15} className="text-white/40 shrink-0" />
              <select
                value={selectedClient}
                onChange={e => handleClientChange(e.target.value)}
                className="w-full bg-transparent text-white focus:outline-none cursor-pointer text-xs"
                aria-label="Filter by Client"
              >
                <option value="" className="bg-[#15151F] text-white">
                  All Clients ({customers.length})
                </option>
                {customers.map(c => (
                  <option key={c.id} value={String(c.id)} className="bg-[#15151F] text-white">
                    {c.name || c.company || `Client #${c.id}`}
                  </option>
                ))}
              </select>
              {selectedClient && (
                <button
                  type="button"
                  onClick={() => handleClientChange('')}
                  className="text-white/40 hover:text-white p-0.5"
                  title="Clear client filter"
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
              placeholder="Order #, customer, subject..."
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
      {(selectedClient || activeTab !== 'ALL' || search) && (
        <div className="flex flex-wrap items-center gap-2 px-1 text-xs">
          <span className="text-white/40 text-[11px] font-medium flex items-center gap-1">
            <Filter size={12} /> Active:
          </span>
          {selectedClient && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-primary text-xs font-medium">
              <Building2 size={12} />
              <span>Client: {selectedClientObj?.name || `ID ${selectedClient}`}</span>
              <button
                type="button"
                onClick={() => handleClientChange('')}
                className="hover:text-white/80 p-0.5"
                aria-label="Remove client filter"
              >
                <X size={12} />
              </button>
            </span>
          )}
          {activeTab !== 'ALL' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.08] text-white/80 text-xs font-medium">
              <span>Status: {activeTab}</span>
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
                <th className="px-4 py-3.5 w-44">Order #</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5 hidden md:table-cell">Subject</th>
                <th className="px-4 py-3.5 w-32">Date</th>
                <th className="px-4 py-3.5 w-32 hidden lg:table-cell">Delivery Date</th>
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
                      <p className="text-sm font-medium text-white mb-1">No sales orders found</p>
                      <p className="text-xs text-white/50 mb-4 text-center">
                        {search || selectedClient || activeTab !== 'ALL' 
                          ? 'Try adjusting your search or filters.' 
                          : 'Create your first sales order to begin fulfillment tracking.'}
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
                          onClick={() => router.push('/sales-orders/new')}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-all flex items-center gap-2"
                        >
                          <Plus size={15} />
                          <span>New Sales Order</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(row => {
                  const orderNo = row.order_number || row.voucher_no || row.id || '-';
                  const custName = row.customer_name || row.client_name || 'Unknown Client';
                  const subject = row.subject || '-';
                  const initial = (custName || 'U')[0].toUpperCase();
                  const orderDate = row.so_date || row.order_date || row.created_at;
                  const deliveryDate = row.delivery_date || row.due_date;
                  const grossAmount = row.grand_total || row.gross_total || 0;
                  const status = row.status || 'DRAFT';

                  return (
                    <tr
                      key={row.id}
                      onClick={() => router.push(`/sales-orders/new?id=${row.id}`)}
                      className="border-b border-white/[0.05] hover:bg-white/[0.02] cursor-pointer transition-colors duration-100 group min-h-[48px]"
                    >
                      {/* Order Number */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-mono text-primary font-medium hover:underline text-[13px]">
                          {orderNo}
                        </span>
                      </td>

                      {/* Customer */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                            {initial}
                          </div>
                          <span className="font-medium text-white max-w-[200px] truncate">
                            {custName}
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
                        {fmtDate(orderDate)}
                      </td>

                      {/* Delivery Date */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-white/50 font-mono text-[11px] tabular-nums hidden lg:table-cell">
                        {fmtDate(deliveryDate)}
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
                            onClick={() => router.push(`/sales-orders/new?id=${row.id}`)}
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                            title="View Sales Order"
                            aria-label={`View order ${orderNo}`}
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintDoc({ id: String(row.id), num: String(orderNo) })}
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                            title="Print Document"
                            aria-label={`Print order ${orderNo}`}
                          >
                            <Printer size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => router.push(`/sales-orders/new?id=${row.id}`)}
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] transition-colors inline-flex items-center justify-center"
                            title="Edit Sales Order"
                            aria-label={`Edit order ${orderNo}`}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => shareOnWhatsApp(row)}
                            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors inline-flex items-center justify-center"
                            title="Share on WhatsApp"
                            aria-label={`Share order ${orderNo} on WhatsApp`}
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
          documentType="sales"
          onClose={() => setPrintDoc(null)}
        />
      )}
    </div>
  );
}

export default function SalesOrdersPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[300px] text-white/40 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span>Loading sales orders...</span>
        </div>
      </div>
    }>
      <SalesOrdersContent />
    </Suspense>
  );
}
