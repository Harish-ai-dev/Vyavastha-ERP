"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  ShoppingCart,
  Users,
  Briefcase,
  Plus,
  TrendingUp,
  Package,
  BookOpen,
  DollarSign,
  Truck,
  Command,
} from 'lucide-react';
import { api } from '@/api/client';
import { SmartPicker, SmartPickerItem, SmartPickerPrefix } from './SmartPicker';

function extractList(res: PromiseSettledResult<any>): any[] {
  if (res.status !== 'fulfilled' || !res.value) return [];
  const d = res.value;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.items)) return d.items;
  if (Array.isArray(d?.results)) return d.results;
  return [];
}

export function GlobalCommandPalette() {
  const [isOpen, setIsOpen] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const queryClient = useQueryClient();
  const router = useRouter();

  // Listen for Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsOpen((open) => !open);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Listen to custom Topbar click event
  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener('open-command-palette', handleOpen);
    return () => window.removeEventListener('open-command-palette', handleOpen);
  }, []);

  // Re-fetch live DB records whenever catalog/parties change
  useEffect(() => {
    const bump = () => {
      setRefreshNonce((n) => n + 1);
      queryClient.invalidateQueries({ queryKey: ['global-palette-live'] });
    };
    window.addEventListener('vyavastha-catalog-changed', bump);
    window.addEventListener('vyavastha-parties-changed', bump);
    return () => {
      window.removeEventListener('vyavastha-catalog-changed', bump);
      window.removeEventListener('vyavastha-parties-changed', bump);
    };
  }, [queryClient]);

  const loadLiveRecords = useCallback(async (): Promise<SmartPickerItem[]> => {
    const [itemsRes, partiesRes, quotesRes, invoicesRes] = await Promise.allSettled([
      api.getItems(200),
      api.getClients(200),
      api.getQuotations({ limit: 50 }),
      api.getInvoices(50),
    ]);

    const dbItems: SmartPickerItem[] = extractList(itemsRes).map((item: any) => {
      const name = item.name || item.item_name || 'Catalog Item';
      const code = item.item_id || item.sku || '';
      const hsn = item.hsn_sac || item.hsn_sac_code ? `HSN ${item.hsn_sac || item.hsn_sac_code}` : '';
      const stock = `Stock: ${Number(item.current_stock ?? 0)}`;
      const price = Number(item.selling_price ?? item.sales_price ?? 0);
      return {
        id: `db-item-${item.id}`,
        title: name,
        description: [code, hsn, stock].filter(Boolean).join(' • '),
        category: 'Items',
        meta: `₹${price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
        icon: <Package size={18} className="text-indigo-400" />,
        keywords: [name, code, item.hsn_sac, item.brand, item.item_type, 'item', 'product', '/'].filter(Boolean),
        raw: { url: `/items/${item.id}` },
      };
    });

    const dbParties: SmartPickerItem[] = extractList(partiesRes).map((party: any) => {
      const name = party.legal_name || party.trade_name || party.name || 'Party';
      return {
        id: `db-party-${party.id}`,
        title: name,
        description: [party.party_type, party.city, party.gstin].filter(Boolean).join(' • ') || 'Party',
        category: 'Parties',
        meta: party.gstin || party.party_type || undefined,
        icon: <Users size={18} className="text-blue-400" />,
        keywords: [name, party.trade_name, party.gstin, party.city, party.phone, '@'].filter(Boolean),
        raw: { url: `/accounts/${party.id}` },
      };
    });

    const dbQuotes: SmartPickerItem[] = extractList(quotesRes).map((q: any) => ({
      id: `db-quote-${q.id}`,
      title: q.quotation_number || q.ref_no || 'Quotation',
      description: [q.customer_name || q.party_name, q.subject, q.status].filter(Boolean).join(' • '),
      category: 'Documents',
      meta: q.status || undefined,
      icon: <FileText size={18} className="text-[#4F8EF7]" />,
      keywords: [q.quotation_number, q.customer_name, q.subject, '#'].filter(Boolean),
      raw: { url: `/quotations/${q.id}` },
    }));

    const dbInvoices: SmartPickerItem[] = extractList(invoicesRes).map((inv: any) => ({
      id: `db-inv-${inv.id}`,
      title: inv.invoice_number || 'Sales Invoice',
      description: [inv.customer_name || inv.party_name, inv.status].filter(Boolean).join(' • '),
      category: 'Documents',
      meta: `₹${Number(inv.grand_total ?? inv.total_amount ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      icon: <ShoppingCart size={18} className="text-emerald-400" />,
      keywords: [inv.invoice_number, inv.customer_name, '#'].filter(Boolean),
      raw: { url: `/invoices/${inv.id}` },
    }));

    return [...dbItems, ...dbParties, ...dbQuotes, ...dbInvoices];
  }, []);

  const { data: liveItems = [], isFetching: loading } = useQuery({
    queryKey: ['global-palette-live', refreshNonce],
    enabled: isOpen,
    refetchOnMount: 'always',
    queryFn: loadLiveRecords,
  });

  const prefixes: SmartPickerPrefix[] = useMemo(
    () => [
      { prefix: '>', label: 'Commands', hint: 'Type a command or shortcut (e.g. > New)' },
      { prefix: '#', label: 'Vouchers', hint: 'Search vouchers & documents (e.g. # Invoice)' },
      { prefix: '@', label: 'Parties', hint: 'Search customers and vendors (e.g. @ Tata)' },
      { prefix: '/', label: 'Modules', hint: 'Jump to a system module (e.g. / Ledgers)' },
    ],
    []
  );

  const staticItems: SmartPickerItem[] = useMemo(
    () => [
      // Commands (>)
      {
        id: 'cmd-new-quote',
        title: 'New Quotation',
        description: 'Create a new commercial estimate or sales quotation',
        category: 'Commands',
        meta: 'Alt+N',
        icon: <Plus size={18} className="text-[#4F8EF7]" />,
        keywords: ['quote', 'create', 'new', 'estimate', 'proposal', '>'],
        raw: { url: '/quotations/new' },
      },
      {
        id: 'cmd-new-invoice',
        title: 'New Tax Invoice',
        description: 'Create a GST compliant sales invoice',
        category: 'Commands',
        meta: 'Invoice',
        icon: <Plus size={18} className="text-emerald-400" />,
        keywords: ['bill', 'sale', 'tax', 'invoice', '>'],
        raw: { url: '/invoices/new' },
      },
      {
        id: 'cmd-new-so',
        title: 'New Sales Order',
        description: 'Record confirmed customer sales order',
        category: 'Commands',
        meta: 'Sales Order',
        icon: <Plus size={18} className="text-cyan-400" />,
        keywords: ['order', 'so', '>'],
        raw: { url: '/sales-orders/new' },
      },
      {
        id: 'cmd-new-po',
        title: 'New Purchase Order',
        description: 'Issue procurement purchase order to vendor',
        category: 'Commands',
        meta: 'PO',
        icon: <Plus size={18} className="text-purple-400" />,
        keywords: ['vendor', 'purchase', 'po', '>'],
        raw: { url: '/purchase-orders/new' },
      },
      {
        id: 'cmd-new-jv',
        title: 'New Journal Voucher',
        description: 'Post double-entry journal voucher transaction',
        category: 'Commands',
        meta: 'Journal',
        icon: <Plus size={18} className="text-amber-400" />,
        keywords: ['journal', 'voucher', 'jv', 'accounts', '>'],
        raw: { url: '/vouchers/journal' },
      },
      {
        id: 'cmd-new-dn',
        title: 'New Delivery Note (Challan)',
        description: 'Create dispatch delivery note or goods challan',
        category: 'Commands',
        meta: 'Challan',
        icon: <Truck size={18} className="text-rose-400" />,
        keywords: ['dispatch', 'delivery', 'challan', 'dn', '>'],
        raw: { url: '/delivery-notes/new' },
      },

      // Documents & Vouchers (#)
      {
        id: 'doc-quotations',
        title: 'Quotations Directory',
        description: 'View, filter, edit, and approve all quotations',
        category: 'Documents',
        meta: 'Directory',
        icon: <FileText size={18} className="text-[#4F8EF7]" />,
        keywords: ['quotes', 'estimates', 'proposals', '#'],
        raw: { url: '/quotations' },
      },
      {
        id: 'doc-invoices',
        title: 'Invoices Directory',
        description: 'Commercial invoices, payment receipts, and GST ledgers',
        category: 'Documents',
        meta: 'Directory',
        icon: <ShoppingCart size={18} className="text-emerald-400" />,
        keywords: ['bills', 'invoices', 'receipts', '#'],
        raw: { url: '/invoices' },
      },
      {
        id: 'doc-delivery-notes',
        title: 'Delivery Notes (Challans)',
        description: 'Dispatch orders, material outwards, tracking',
        category: 'Documents',
        meta: 'Logistics',
        icon: <Truck size={18} className="text-rose-400" />,
        keywords: ['delivery', 'challan', 'dispatch', '#'],
        raw: { url: '/delivery-notes' },
      },
      {
        id: 'doc-sales-orders',
        title: 'Sales Orders',
        description: 'Confirmed client order register',
        category: 'Documents',
        meta: 'Sales',
        icon: <FileText size={18} className="text-cyan-400" />,
        keywords: ['orders', 'sales', '#'],
        raw: { url: '/sales-orders' },
      },
      {
        id: 'doc-purchase-orders',
        title: 'Purchase Orders',
        description: 'Vendor purchase contracts & tracking',
        category: 'Documents',
        meta: 'Purchases',
        icon: <FileText size={18} className="text-purple-400" />,
        keywords: ['po', 'purchase', 'vendors', '#'],
        raw: { url: '/purchase-orders' },
      },

      // Parties & Customers (@)
      {
        id: 'party-accounts',
        title: 'Customer & Client Accounts',
        description: 'Master directory of business clients and GSTIN profiles',
        category: 'Parties',
        meta: 'Directory',
        icon: <Users size={18} className="text-blue-400" />,
        keywords: ['customer', 'client', 'party', 'gstin', '@'],
        raw: { url: '/accounts' },
      },
      {
        id: 'party-receivables',
        title: 'Outstanding Receivables',
        description: 'Overdue invoices, customer aging, debt ledger',
        category: 'Parties',
        meta: 'Receivables',
        icon: <DollarSign size={18} className="text-emerald-400" />,
        keywords: ['aging', 'debt', 'receivable', 'customers', '@'],
        raw: { url: '/receivable' },
      },
      {
        id: 'party-payables',
        title: 'Outstanding Payables',
        description: 'Vendor balances, upcoming disbursements',
        category: 'Parties',
        meta: 'Payables',
        icon: <DollarSign size={18} className="text-rose-400" />,
        keywords: ['payables', 'vendors', 'supplier', '@'],
        raw: { url: '/payable' },
      },

      // Modules & Navigation (/)
      {
        id: 'mod-accounting',
        title: 'Accounting & General Ledger',
        description: 'Chart of accounts, balance sheet, trial balance',
        category: 'Modules',
        meta: 'Module',
        icon: <TrendingUp size={18} className="text-amber-400" />,
        keywords: ['finance', 'chart', 'ledger', 'accounting', '/'],
        raw: { url: '/ledgers' },
      },
      {
        id: 'mod-items',
        title: 'Master Items & Catalog',
        description: 'Products, rate masters, HSN codes, and inventory entries',
        category: 'Modules',
        meta: 'Module',
        icon: <Package size={18} className="text-indigo-400" />,
        keywords: ['stock', 'items', 'products', 'inventory', 'catalog', '/'],
        raw: { url: '/items' },
      },
      {
        id: 'mod-tenders',
        title: 'GeM & Project Pipeline',
        description: 'Public tenders, government bids, and project tracker',
        category: 'Modules',
        meta: 'Module',
        icon: <Briefcase size={18} className="text-purple-400" />,
        keywords: ['gem', 'pipeline', 'tenders', 'bids', 'projects', '/'],
        raw: { url: '/gem/pipeline' },
      },
      {
        id: 'mod-financials',
        title: 'Financial Reports & P&L',
        description: 'Comprehensive financial reporting & tax summary',
        category: 'Modules',
        meta: 'Module',
        icon: <BookOpen size={18} className="text-emerald-400" />,
        keywords: ['profit', 'loss', 'balance', 'reports', 'financial', '/'],
        raw: { url: '/financial-reports' },
      },
    ],
    []
  );

  const items = useMemo(() => [...liveItems, ...staticItems], [liveItems, staticItems]);

  if (!isOpen) return null;

  return (
    <SmartPicker
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
      mode="modal"
      selection="single"
      title="Global Command Palette"
      icon={<Command size={18} />}
      placeholder="Type a command, or search (> commands, # vouchers, @ parties, / modules)..."
      groups={true}
      prefixes={prefixes}
      isLoading={loading}
      refreshKey={refreshNonce}
      recentsKey="global_command_palette"
      source={items}
      onSelect={(item) => {
        if (item.raw?.url) {
          router.push(item.raw.url);
        }
      }}
    />
  );
}
