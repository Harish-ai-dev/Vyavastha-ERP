"use client";

import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect, useRef, useMemo, useCallback, useSyncExternalStore } from 'react';
import { 
  Bell, 
  Search, 
  Command, 
  Sun, 
  Moon, 
  FileText, 
  Package, 
  Users, 
  ShieldCheck, 
  CheckCheck, 
  RotateCw, 
  Trash2, 
  X, 
  ArrowUpRight, 
  BellOff,
  Menu
} from 'lucide-react';
import { getAuthToken } from '@/api/client';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { AiStatusPill } from '@/components/nomo-ai/AiStatusPill';

const PAGE_TITLES: Record<string, { title: string; sub: string }> = {
  '/dashboard':        { title: 'Dashboard',            sub: 'Financial Overview & KPIs' },
  '/invoices':         { title: 'Sales Invoices',        sub: 'Billing & GST Compliance' },
  '/quotations':       { title: 'Quotations',            sub: 'Estimates & Proposals' },
  '/purchase-orders':  { title: 'Purchase Orders',       sub: 'Vendor Procurement' },
  '/purchases':        { title: 'Purchases & Bills',     sub: 'Vendor Invoices & Expenses' },
  '/tenders':          { title: 'GeM Tenders',           sub: 'Bidding & Contract Pipeline' },
  '/jobs':             { title: 'Work Orders',           sub: 'Field Service Dispatch' },
  '/attendance':       { title: 'Workforce Tracking',    sub: 'Live Map & Attendance' },
  '/assets':           { title: 'Asset Registry',        sub: 'Equipment Management' },
  '/rma':              { title: 'RMA / Returns',         sub: 'Defective Parts Tracking' },
  '/accounts':         { title: 'Master Accounts',       sub: 'Parties & Ledgers' },
  '/items':            { title: 'Inventory Master',      sub: 'Stock & SKUs' },
  '/masters':          { title: 'Masters Config',        sub: 'Units, Tax & Sundries' },
  '/accounting':       { title: 'Chart of Accounts',     sub: 'General Ledger Hierarchy' },
  '/ledgers':          { title: 'Chart of Accounts',     sub: 'General Ledger Hierarchy' },
  '/vouchers/journal': { title: 'Journal Voucher',       sub: 'Double-entry Adjustment' },
  '/vouchers/payment': { title: 'Payment Voucher',       sub: 'Disbursements & Vouchers' },
  '/financial-reports':{ title: 'Financial Reports',     sub: 'P&L, Balance Sheet & Trial Balance' },
  '/receivable':       { title: 'Accounts Receivable',   sub: 'Customer Aging & Inflow' },
  '/payable':          { title: 'Accounts Payable',      sub: 'Vendor Liabilities' },
  '/gst':              { title: 'GST Compliance',        sub: 'GSTR-1, GSTR-3B & E-Way Bills' },
  '/cheques':          { title: 'Cheque Registry',       sub: 'Bank Clearance & Register' },
  '/settings':         { title: 'System Settings',       sub: 'Company Profile & Preferences' },
  '/audit-logs':       { title: 'MCA Audit Trail',       sub: 'Compliant Edit History' },
  '/account':          { title: 'My Account',            sub: 'User Profile & Security' },
};

type NotificationCategory = 'all' | 'quotes' | 'inventory' | 'clients' | 'system';

interface NotificationItem {
  id: string | number;
  title?: string;
  desc?: string;
  body?: string;
  time?: string;
  category?: string;
  link?: string;
}

const emptySubscribe = () => () => {};

function subscribeThemeChange(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener('vyavastha-theme-change', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('vyavastha-theme-change', callback);
  };
}

function getIsDarkSnapshot(): boolean {
  if (typeof window === 'undefined') return true;
  return localStorage.getItem('theme') !== 'light';
}

function readStoredIdSet(key: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(key);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [timeMs, setTimeMs] = useState<number>(() => Date.now());
  
  // Notification Center State
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(() => readStoredIdSet('vyavastha_read_notifs'));
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => readStoredIdSet('vyavastha_dismissed_notifs'));
  const [notifTab, setNotifTab] = useState<NotificationCategory>('all');
  const [isLoadingNotifs, setIsLoadingNotifs] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const isDark = useSyncExternalStore(subscribeThemeChange, getIsDarkSnapshot, () => true);

  useEffect(() => {
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    }
  }, [isDark]);

  const toggleTheme = () => {
    const next = !isDark;
    localStorage.setItem('theme', next ? 'dark' : 'light');
    window.dispatchEvent(new Event('vyavastha-theme-change'));
  };

  useEffect(() => {
    const t = setInterval(() => setTimeMs(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  // Fetch live notifications
  const fetchNotifications = useCallback(async () => {
    const token = getAuthToken() || '';
    if (!token) return;
    setIsLoadingNotifs(true);
    try {
      const res = await fetch('/api/v1/dashboard/notifications/recent', {
        credentials: 'include',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data) ? data : (data?.notifications || []);
        setNotifications(items);
      }
    } catch {
      // Graceful fallback
    } finally {
      setIsLoadingNotifs(false);
    }
  }, []);

  // Click outside and Escape key handler for popover
  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

  // Filtered notifications
  const visibleNotifications = useMemo(() => {
    return notifications.filter(n => !dismissedIds.has(String(n.id)));
  }, [notifications, dismissedIds]);

  const filteredNotifications = useMemo(() => {
    if (notifTab === 'all') return visibleNotifications;
    return visibleNotifications.filter(n => n.category === notifTab);
  }, [visibleNotifications, notifTab]);

  const unreadCount = useMemo(() => {
    return visibleNotifications.filter(n => !readIds.has(String(n.id))).length;
  }, [visibleNotifications, readIds]);

  // Handlers
  const handleMarkAllRead = () => {
    const allIds = new Set([...readIds, ...visibleNotifications.map(n => String(n.id))]);
    setReadIds(allIds);
    try {
      localStorage.setItem('vyavastha_read_notifs', JSON.stringify(Array.from(allIds)));
    } catch {}
  };

  const handleDismissOne = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(dismissedIds);
    next.add(id);
    setDismissedIds(next);
    try {
      localStorage.setItem('vyavastha_dismissed_notifs', JSON.stringify(Array.from(next)));
    } catch {}
  };

  const handleClearAll = () => {
    const next = new Set([...dismissedIds, ...visibleNotifications.map(n => String(n.id))]);
    setDismissedIds(next);
    try {
      localStorage.setItem('vyavastha_dismissed_notifs', JSON.stringify(Array.from(next)));
    } catch {}
  };

  const handleClickItem = (n: NotificationItem) => {
    const next = new Set(readIds);
    next.add(String(n.id));
    setReadIds(next);
    try {
      localStorage.setItem('vyavastha_read_notifs', JSON.stringify(Array.from(next)));
    } catch {}

    setNotifOpen(false);
    if (n.link) {
      router.push(n.link);
    }
  };

  const pageKey = Object.keys(PAGE_TITLES)
    .filter(k => pathname === k || (k !== '/' && pathname?.startsWith(k)))
    .sort((a, b) => b.length - a.length)[0] || '/dashboard';
  
  const pageInfo = PAGE_TITLES[pageKey] || { title: 'Vyavastha ERP', sub: 'Enterprise Finance & Operations' };
  
  const { username: stickyUsername, roleLabel } = useCurrentUser();
  const username = stickyUsername || 'User';
  const role = roleLabel || 'User';

  const dateString = mounted
    ? new Date(timeMs).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
    : 'Live Session';

  return (
    <header className="w-full h-14 border-b border-border bg-card/95 backdrop-blur-md flex items-center justify-between gap-2 px-3 sm:px-6 shrink-0 z-40 text-foreground">
        
        {/* Left: Mobile Drawer Trigger + Page Title & Breadcrumb */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 sm:flex-initial sm:shrink-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('toggle-mobile-sidebar'))}
            aria-label="Open navigation menu"
            className="lg:hidden w-10 h-10 -ml-1 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <Menu size={18} aria-hidden="true" />
          </button>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <p className="m-0 text-sm sm:text-base font-bold text-foreground tracking-tight truncate">
                {pageInfo.title}
              </p>
            </div>
            <span className="hidden md:inline-block text-[11px] font-medium text-muted-foreground truncate">
              {pageInfo.sub}
            </span>
          </div>
        </div>

        {/* Center: Command Search Bar */}
        <div className="flex-1 max-w-sm mx-4 hidden sm:block">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('open-command-palette'))}
            aria-label="Search vouchers, accounts, items (Ctrl+K)"
            className="w-full h-9 flex items-center justify-between px-3 rounded-lg bg-background border border-input text-muted-foreground hover:text-foreground hover:border-primary/40 text-xs transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 truncate">
              <Search size={13} className="text-primary shrink-0" />
              <span className="truncate">Search vouchers, accounts, items...</span>
            </div>
            <div className="flex items-center gap-0.5 text-[10px] font-mono font-bold text-muted-foreground bg-muted px-1.5 py-0.5 rounded border border-border shrink-0 ml-2">
              <Command size={10} />
              <span>K</span>
            </div>
          </button>
        </div>

        {/* Right Section: Date + Actions + Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          
          {/* Live Date Pill */}
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/40 border border-border text-xs font-mono text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
            {dateString}
          </div>

          <div className="hidden lg:block w-px h-5 bg-border" />

          {/* nomo ai Live Status Pill (AI+ : <status>) */}
          <AiStatusPill />

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            {isDark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
          </button>

          {/* Notifications Center Trigger & Apple HIG Popover */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                if (!notifOpen) fetchNotifications();
                setNotifOpen(!notifOpen);
              }}
              title="System Alerts & Notifications"
              aria-label="Open Notification Center"
              aria-expanded={notifOpen}
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-lg border flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 relative ${
                notifOpen 
                  ? 'bg-primary/15 text-primary border-primary/40 shadow-xs' 
                  : 'border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              <Bell size={15} aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-[9px] font-bold min-w-[16px] h-4 px-1 rounded-full border-2 border-background flex items-center justify-center shadow-xs">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {/* Apple HIG Notification Center Popover */}
            {notifOpen && (
              <div 
                className="absolute top-11 right-0 w-[420px] max-w-[calc(100vw-2rem)] bg-card/95 text-card-foreground backdrop-blur-2xl border border-border rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-[82vh] animate-fade-in text-left"
                role="dialog"
                aria-label="Notification Center"
              >
                {/* Header */}
                <div className="px-5 py-3.5 border-b border-border flex items-center justify-between bg-muted/20">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
                      <Bell size={15} aria-hidden="true" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="m-0 text-sm font-bold text-foreground tracking-tight">
                          Notification Center
                        </h3>
                        {unreadCount > 0 && (
                          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-primary text-primary-foreground">
                            {unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground m-0">Live alerts &amp; audit events</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={fetchNotifications}
                      disabled={isLoadingNotifs}
                      title="Refresh alerts"
                      aria-label="Refresh alerts"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer border-0 bg-transparent disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <RotateCw size={13} className={isLoadingNotifs ? 'animate-spin text-primary' : ''} aria-hidden="true" />
                    </button>

                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        title="Mark all as read"
                        aria-label="Mark all as read"
                        className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-primary/80 px-2 py-1 rounded-lg hover:bg-primary/10 transition-colors cursor-pointer border-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <CheckCheck size={13} aria-hidden="true" />
                        <span>Mark Read</span>
                      </button>
                    )}

                    {visibleNotifications.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAll}
                        title="Clear all notifications"
                        aria-label="Clear all notifications"
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer border-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* macOS Style Segmented Control Filter Tabs */}
                <div className="px-3 py-2 border-b border-border bg-muted/40 flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'all', label: 'All', count: visibleNotifications.length },
                      { id: 'quotes', label: 'Sales', count: visibleNotifications.filter(n => n.category === 'quotes').length },
                      { id: 'inventory', label: 'Inventory', count: visibleNotifications.filter(n => n.category === 'inventory').length },
                      { id: 'clients', label: 'Parties', count: visibleNotifications.filter(n => n.category === 'clients').length },
                      { id: 'system', label: 'System', count: visibleNotifications.filter(n => n.category === 'system').length },
                    ] as const
                  ).map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setNotifTab(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 transition-all cursor-pointer border flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        notifTab === tab.id
                          ? 'bg-card text-foreground shadow-xs border-border/60'
                          : 'bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-card/40'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.count > 0 && (
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                          notifTab === tab.id ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'
                        }`}>
                          {tab.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Scrollable Notification Cards List */}
                <div className="flex-1 overflow-y-auto divide-y divide-border/40 p-2 space-y-1.5 max-h-[380px]">
                  {filteredNotifications.length === 0 ? (
                    <div className="py-12 px-6 text-center">
                      <div className="w-12 h-12 rounded-2xl bg-muted/40 border border-border text-muted-foreground flex items-center justify-center mx-auto mb-3">
                        <BellOff size={20} aria-hidden="true" />
                      </div>
                      <h4 className="text-xs font-bold text-foreground m-0 mb-1">All Caught Up</h4>
                      <p className="text-[11px] text-muted-foreground m-0 max-w-xs mx-auto">
                        No active notifications in this category. All invoices, inventory thresholds, and audit trails are operating nominally.
                      </p>
                    </div>
                  ) : (
                    filteredNotifications.map((n) => {
                      const isUnread = !readIds.has(String(n.id));
                      const iconTheme = (() => {
                        switch (n.category) {
                          case 'inventory':
                            return {
                              bg: 'bg-amber-500/15 border-amber-500/30 text-amber-500 dark:text-amber-400',
                              badge: 'Inventory',
                              badgeStyle: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
                              icon: <Package size={16} aria-hidden="true" />
                            };
                          case 'quotes':
                            return {
                              bg: 'bg-primary/15 border-primary/30 text-primary',
                              badge: 'Proposal',
                              badgeStyle: 'bg-primary/10 text-primary border-primary/20',
                              icon: <FileText size={16} aria-hidden="true" />
                            };
                          case 'clients':
                            return {
                              bg: 'bg-purple-500/15 border-purple-500/30 text-purple-600 dark:text-purple-400',
                              badge: 'Party',
                              badgeStyle: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
                              icon: <Users size={16} aria-hidden="true" />
                            };
                          default:
                            return {
                              bg: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400',
                              badge: 'System',
                              badgeStyle: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
                              icon: <ShieldCheck size={16} aria-hidden="true" />
                            };
                        }
                      })();

                      return (
                        <div
                          key={n.id}
                          onClick={() => handleClickItem(n)}
                          className={`group relative p-3 rounded-xl transition-all duration-150 cursor-pointer flex items-start gap-3 border ${
                            isUnread
                              ? 'bg-card hover:bg-muted/60 border-border shadow-xs'
                              : 'bg-card/40 hover:bg-muted/40 border-border/40 opacity-80 hover:opacity-100'
                          }`}
                        >
                          {/* Squircle Icon */}
                          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${iconTheme.bg}`}>
                            {iconTheme.icon}
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0 pr-5">
                            <div className="flex items-center gap-1.5 mb-1">
                              <span className="text-xs font-bold text-foreground tracking-tight truncate">
                                {n.title}
                              </span>
                              {isUnread && (
                                <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" aria-label="Unread alert" />
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-relaxed m-0 mb-2 line-clamp-2">
                              {n.desc || n.body}
                            </p>
                            <div className="flex items-center gap-2">
                              <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${iconTheme.badgeStyle}`}>
                                {iconTheme.badge}
                              </span>
                              <span className="text-[10px] text-muted-foreground/75 font-mono">
                                {n.time}
                              </span>
                            </div>
                          </div>

                          {/* Dismiss Cross Button */}
                          <button
                            type="button"
                            onClick={(e) => handleDismissOne(String(n.id), e)}
                            title="Dismiss notification"
                            aria-label="Dismiss notification"
                            className="absolute top-3 right-3 w-6 h-6 rounded-lg bg-transparent hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer border-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          >
                            <X size={12} aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t border-border bg-muted/30 flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                    <span>PostgreSQL live sync</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      router.push('/audit-logs');
                    }}
                    className="text-primary hover:text-primary/80 font-semibold flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                  >
                    <span>MCA Audit Trail</span>
                    <ArrowUpRight size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* User Profile Chip */}
          <button
            type="button"
            onClick={() => router.push('/account')}
            aria-label={`User profile: ${username} (${role})`}
            className="flex items-center gap-2 p-1 sm:pl-1 sm:pr-3 sm:py-1 rounded-lg border border-border bg-background hover:bg-muted text-foreground cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <div className="w-7 h-7 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shrink-0" aria-hidden="true">
              {username.charAt(0).toUpperCase()}
            </div>
            <div className="flex flex-col text-left leading-tight hidden sm:flex" aria-hidden="true">
              <span className="text-xs font-bold text-foreground">
                {username}
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">
                {role}
              </span>
            </div>
          </button>
        </div>
    </header>
  );
}
