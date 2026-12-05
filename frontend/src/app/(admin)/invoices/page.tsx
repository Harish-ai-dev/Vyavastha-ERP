"use client";

import { useState, useMemo, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { ColumnDef } from '@tanstack/react-table';
import { 
  Plus, 
  Search, 
  FileText, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  IndianRupee, 
  X, 
  Printer, 
  Eye, 
  Edit3,
  Building2,
  Filter,
  Share2,
  CheckCheck,
  CreditCard,
  BookOpen,
  ArrowUpDown,
  Download
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/StatusBadge';
import { SmartDataTable } from '@/components/SmartDataTable';
import { CardSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import { 
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import UniversalPrintModal from '@/components/UniversalPrintModal';
import { PaymentReconcileDialog } from '@/components/invoice/PaymentReconcileDialog';
import { InvoiceJournalDrawer } from '@/components/invoice/InvoiceJournalDrawer';
import { FormRatingBadge } from '@/components/FormRatingBadge';

type StatusTab = 'ALL' | 'PAID' | 'PENDING' | 'OVERDUE' | 'DRAFT';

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

const getDueStatus = (dueDateStr?: string | null, statusStr?: string | null) => {
  const normStatus = (statusStr || '').toUpperCase();
  if (normStatus === 'PAID') {
    return { label: 'Settled', className: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' };
  }
  if (!dueDateStr) {
    return { label: '—', className: 'text-muted-foreground/60 bg-muted/40 border-border' };
  }
  try {
    const due = new Date(dueDateStr);
    if (isNaN(due.getTime())) return { label: '—', className: 'text-muted-foreground/60 bg-muted/40 border-border' };
    
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfDue = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
    const diffDays = Math.round((startOfDue - startOfToday) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { 
        label: `Overdue (${Math.abs(diffDays)}d)`, 
        className: 'text-rose-400 bg-rose-500/10 border-rose-500/20 font-medium' 
      };
    }
    if (diffDays === 0) {
      return { 
        label: 'Due Today', 
        className: 'text-amber-400 bg-amber-500/10 border-amber-500/20 font-medium' 
      };
    }
    return { 
      label: `Due in ${diffDays}d`, 
      className: 'text-muted-foreground bg-muted/40 border-border' 
    };
  } catch {
    return { label: '—', className: 'text-muted-foreground/60 bg-muted/40 border-border' };
  }
};

const shareOnWhatsApp = (invoice: any) => {
  const num = invoice.invoice_number || invoice.voucher_no || 'INV';
  const party = invoice.customer_name || 'Customer';
  const amt = fmtAmt(invoice.gross_total || invoice.grand_total || 0);
  const date = fmtDate(invoice.invoice_date || invoice.created_at);
  const msg = encodeURIComponent(
    `Dear ${party},\n\nPlease find tax invoice *${num}* dated ${date} for *${amt}*.\n\nKindly acknowledge and process payment at your earliest convenience.\n\nThank you,\nAccounts Team`
  );
  window.open(`https://wa.me/?text=${msg}`, '_blank');
};

function InvoicesContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  // State
  const paramTab = searchParams.get('status')?.toUpperCase();
  const initialTab: StatusTab = (paramTab && ['ALL', 'PAID', 'PENDING', 'OVERDUE', 'DRAFT'].includes(paramTab)) 
    ? (paramTab as StatusTab) 
    : 'ALL';

  const [activeTab, setActiveTabState] = useState<StatusTab>(initialTab);
  const [selectedClient, setSelectedClientState] = useState(searchParams.get('client') || '');
  const [printDoc, setPrintDoc] = useState<{ id: string; num: string; clientName?: string } | null>(null);
  
  // Modals state
  const [reconcileInvoice, setReconcileInvoice] = useState<any | null>(null);
  const [journalInvoice, setJournalInvoice] = useState<any | null>(null);
  const [postingInvoice, setPostingInvoice] = useState<any | null>(null);
  const [isPosting, setIsPosting] = useState<boolean>(false);

  // Sync state on navigation
  useEffect(() => {
    const currentTab = searchParams.get('status')?.toUpperCase() || 'ALL';
    if (['ALL', 'PAID', 'PENDING', 'OVERDUE', 'DRAFT'].includes(currentTab)) {
      setActiveTabState(currentTab as StatusTab);
    }
    setSelectedClientState(searchParams.get('client') || '');
  }, [searchParams]);

  const updateUrl = useCallback((newTab: StatusTab, newClient: string) => {
    const params = new URLSearchParams();
    if (newTab !== 'ALL') params.set('status', newTab);
    if (newClient.trim()) params.set('client', newClient.trim());
    
    const qs = params.toString();
    const target = qs ? `${pathname}?${qs}` : pathname;
    router.replace(target, { scroll: false });
  }, [pathname, router]);

  const handleTabChange = (tab: StatusTab) => {
    setActiveTabState(tab);
    updateUrl(tab, selectedClient);
  };

  const handleClientChange = (clientId: string) => {
    setSelectedClientState(clientId);
    updateUrl(activeTab, clientId);
  };

  const clearAllFilters = () => {
    setActiveTabState('ALL');
    setSelectedClientState('');
    router.replace(pathname, { scroll: false });
  };

  // Fetch Invoices
  const { data: rawData, isLoading: loading, error } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => api.getInvoices(500),
  });

  const invoices: any[] = useMemo(() => {
    const list = Array.isArray(rawData) ? rawData : [];
    return list.filter((q: any) => {
      const itype = (q.invoice_type || '').toUpperCase();
      return itype !== 'QUOTATION' && itype !== 'QUOTE';
    });
  }, [rawData]);

  // Fetch Clients
  const { data: rawCustomers } = useQuery({
    queryKey: ['customers'],
    queryFn: () => api.getCustomers(),
  });
  const customers: any[] = useMemo(() => (Array.isArray(rawCustomers) ? rawCustomers : []), [rawCustomers]);

  const selectedClientObj = useMemo(() => {
    if (!selectedClient) return null;
    return customers.find(c => String(c.id) === String(selectedClient) || c.name === selectedClient);
  }, [customers, selectedClient]);

  // Execute Posting
  const executePostInvoice = async () => {
    if (!postingInvoice) return;
    setIsPosting(true);
    const toastId = toast.loading('Posting invoice to General Ledger & creating journal…');
    try {
      await api.postInvoice(String(postingInvoice.id));
      toast.success('Invoice posted successfully! Journal entry created.', { id: toastId });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      setPostingInvoice(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to post invoice', { id: toastId });
    } finally {
      setIsPosting(false);
    }
  };

  // Pipeline metrics
  const metrics = useMemo(() => {
    let totalGross = 0;
    let paidCount = 0;
    let paidGross = 0;
    let pendingCount = 0;
    let pendingGross = 0;
    let overdueCount = 0;
    let overdueGross = 0;
    let draftCount = 0;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    for (const inv of invoices) {
      const gross = Number(inv.gross_total || inv.grand_total || inv.total_amount || 0);
      totalGross += gross;

      const status = (inv.status || 'DRAFT').toUpperCase();
      if (status === 'PAID') {
        paidCount += 1;
        paidGross += gross;
      } else if (status === 'DRAFT' || (inv.invoice_type || '').toUpperCase() === 'PROFORMA') {
        draftCount += 1;
        pendingCount += 1;
        pendingGross += gross;
      } else {
        pendingCount += 1;
        pendingGross += gross;

        if (status === 'OVERDUE') {
          overdueCount += 1;
          overdueGross += gross;
        } else if (inv.due_date) {
          const due = new Date(inv.due_date);
          if (!isNaN(due.getTime())) {
            const startOfDue = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
            if (startOfDue < startOfToday) {
              overdueCount += 1;
              overdueGross += gross;
            }
          }
        }
      }
    }

    const collectionRate = totalGross > 0 ? Math.round((paidGross / totalGross) * 100) : 0;

    return {
      totalCount: invoices.length,
      totalGross,
      paidCount,
      paidGross,
      pendingCount,
      pendingGross,
      overdueCount,
      overdueGross,
      draftCount,
      collectionRate,
    };
  }, [invoices]);

  // Filtered rows for SmartDataTable
  const filteredData = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    return invoices.filter(inv => {
      const status = (inv.status || 'DRAFT').toUpperCase();
      const itype = (inv.invoice_type || '').toUpperCase();

      if (activeTab === 'PAID' && status !== 'PAID') return false;
      if (activeTab === 'DRAFT' && status !== 'DRAFT' && itype !== 'PROFORMA') return false;
      if (activeTab === 'PENDING' && status === 'PAID') return false;
      if (activeTab === 'OVERDUE') {
        if (status === 'PAID') return false;
        if (status === 'OVERDUE') {
          // match
        } else if (inv.due_date) {
          const due = new Date(inv.due_date);
          if (isNaN(due.getTime())) return false;
          const startOfDue = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
          if (startOfDue >= startOfToday) return false;
        } else {
          return false;
        }
      }

      if (selectedClient) {
        const qClientId = String(inv.customer_id || inv.client_id || '');
        const qClientName = String(inv.customer_name || inv.client_name || '').toLowerCase();
        if (qClientId !== selectedClient && !qClientName.includes(selectedClient.toLowerCase())) {
          return false;
        }
      }

      return true;
    });
  }, [invoices, activeTab, selectedClient]);

  // SmartDataTable Columns
  const columns: ColumnDef<any>[] = useMemo(() => [
    {
      id: "select",
      header: ({ table }) => (
        <input
          type="checkbox"
          checked={table.getIsAllPageRowsSelected()}
          onChange={(e) => table.toggleAllPageRowsSelected(!!e.target.checked)}
          className="size-3.5 rounded border-border cursor-pointer accent-primary"
          aria-label="Select all rows"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={row.getIsSelected()}
          onChange={(e) => row.toggleSelected(!!e.target.checked)}
          onClick={(e) => e.stopPropagation()}
          className="size-3.5 rounded border-border cursor-pointer accent-primary"
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "invoice_number",
      header: "Invoice #",
      cell: ({ row }) => {
        const inv = row.original;
        const num = inv.invoice_number || inv.voucher_no || `INV-${inv.id}`;
        return (
          <div className="flex flex-col">
            <span className="font-mono font-semibold text-primary text-[13px] hover:underline cursor-pointer">
              {num}
            </span>
            <span className="text-[10px] text-muted-foreground uppercase font-mono">
              {(inv.invoice_type || 'TAX_INVOICE').replace(/_/g, ' ')}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: "customer_name",
      header: "Customer / Client",
      cell: ({ row }) => {
        const inv = row.original;
        const name = inv.customer_name || inv.client_name || "Unknown Client";
        const initial = (name || 'U')[0].toUpperCase();
        return (
          <div className="flex items-center gap-2 max-w-[220px]">
            <div className="size-6 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center text-[11px] font-bold shrink-0">
              {initial}
            </div>
            <div className="min-w-0">
              <span className="font-medium text-foreground text-xs truncate block" title={name}>
                {name}
              </span>
              {inv.customer_gstin && (
                <span className="text-[10px] font-mono text-muted-foreground block truncate">
                  GST: {inv.customer_gstin}
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "invoice_date",
      header: "Date",
      cell: ({ row }) => {
        const d = row.original.invoice_date || row.original.created_at;
        return (
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {fmtDate(d)}
          </span>
        );
      },
    },
    {
      accessorKey: "due_date",
      header: "Due Status",
      cell: ({ row }) => {
        const inv = row.original;
        const dueInfo = getDueStatus(inv.due_date, inv.status);
        return (
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {fmtDate(inv.due_date)}
            </span>
            {dueInfo.label !== '—' && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded border ${dueInfo.className}`}>
                {dueInfo.label}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "gross_total",
      header: () => <div className="text-right">Amount (Gross)</div>,
      cell: ({ row }) => {
        const inv = row.original;
        const gross = inv.gross_total || inv.grand_total || inv.total_amount || 0;
        const residual = inv.amount_residual !== undefined ? inv.amount_residual : gross;
        return (
          <div className="text-right whitespace-nowrap">
            <div className="font-mono font-semibold text-foreground text-xs">
              {fmtAmt(gross)}
            </div>
            {residual < gross && residual > 0 && (
              <div className="font-mono text-[10px] text-amber-400">
                Bal: {fmtAmt(residual)}
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: () => <div className="text-center">Status</div>,
      cell: ({ row }) => {
        const status = (row.original.status || 'DRAFT').toUpperCase();
        return (
          <div className="flex justify-center">
            <StatusBadge status={status} />
          </div>
        );
      },
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      enableSorting: false,
      cell: ({ row }) => {
        const inv = row.original;
        const status = (inv.status || 'DRAFT').toUpperCase();
        const invoiceNo = inv.invoice_number || inv.voucher_no || `INV-${inv.id}`;

        return (
          <div 
            className="flex items-center justify-end gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {/* View / Edit */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={() => router.push(`/invoices/${inv.id}`)}
              title="View Invoice Details"
              className="size-7 text-muted-foreground hover:text-foreground"
            >
              <Eye className="size-3.5" />
            </Button>

            {/* Print with E-Stamp & QR */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={() => setPrintDoc({ id: String(inv.id), num: String(invoiceNo), clientName: inv.customer_name || inv.client_name })}
              title="Print Official Tax Invoice"
              className="size-7 text-muted-foreground hover:text-foreground"
            >
              <Printer className="size-3.5" />
            </Button>

            {/* Record Payment / Reconcile */}
            {status !== 'PAID' && (
              <Button
                variant="outline"
                size="icon-xs"
                onClick={() => setReconcileInvoice(inv)}
                title="Record & Reconcile Payment"
                className="size-7 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 border-emerald-500/30"
              >
                <CreditCard className="size-3.5" />
              </Button>
            )}

            {/* View GL Journal */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={() => setJournalInvoice(inv)}
              title="View General Ledger Journal Posting"
              className="size-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
            >
              <BookOpen className="size-3.5" />
            </Button>

            {/* Post to Ledger if draft/unposted */}
            {(status === 'DRAFT' || !inv.is_posted) && (
              <Button
                variant="outline"
                size="icon-xs"
                onClick={() => setPostingInvoice(inv)}
                title="Post to Double-Entry Ledger"
                className="size-7 text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 border-amber-500/30"
              >
                <CheckCheck className="size-3.5" />
              </Button>
            )}

            {/* WhatsApp Share */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={() => shareOnWhatsApp(inv)}
              title="Share via WhatsApp"
              className="size-7 text-muted-foreground hover:text-emerald-400"
            >
              <Share2 className="size-3.5" />
            </Button>
          </div>
        );
      },
    },
  ], [router]);

  return (
    <div className="w-full space-y-5 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Sales Invoices
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Manage tax invoices, GST Rule 46 compliance, double-entry postings, and receivables.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <FormRatingBadge context="invoice" className="hidden sm:inline-flex" />
          <Button
            variant="default"
            size="sm"
            onClick={() => router.push('/invoices/new')}
            className="h-9 px-3 text-xs font-semibold"
          >
            <Plus className="size-4 mr-1.5" />
            New Invoice
          </Button>
        </div>
      </div>

      {/* KPI Pipeline Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Invoices</span>
            <div className="size-7 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center">
              <FileText className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-foreground">
              {metrics.totalCount}
            </span>
            <span className="text-xs text-muted-foreground">in circulation</span>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            Total Billed: <strong className="text-foreground">{fmtCurrencyShort(metrics.totalGross)}</strong>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Realized Collections</span>
            <div className="size-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-emerald-400">
              {fmtCurrencyShort(metrics.paidGross)}
            </span>
            <Badge variant="success" size="sm">
              {metrics.collectionRate}% Rate
            </Badge>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {metrics.paidCount} settled invoices
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Pending Receivables</span>
            <div className={`size-7 rounded-lg flex items-center justify-center border ${
              metrics.overdueCount > 0 
                ? 'bg-rose-500/10 border-rose-500/20 text-rose-400' 
                : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
            }`}>
              {metrics.overdueCount > 0 ? <AlertCircle className="size-3.5" /> : <Clock className="size-3.5" />}
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-foreground">
              {fmtCurrencyShort(metrics.pendingGross)}
            </span>
            {metrics.overdueCount > 0 && (
              <Badge variant="destructive" size="sm">
                {metrics.overdueCount} Overdue
              </Badge>
            )}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {metrics.pendingCount} unpaid / partial bills
          </div>
        </div>
      </div>

      {/* Tabs & Client Filter Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {(['ALL', 'PENDING', 'PAID', 'OVERDUE', 'DRAFT'] as StatusTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => handleTabChange(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === tab
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              {tab === 'ALL' ? 'All Invoices' : tab.charAt(0) + tab.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        {/* Client Picker */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              value={selectedClient}
              onChange={(e) => handleClientChange(e.target.value)}
              className="h-8 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">All Clients</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {(selectedClient || activeTab !== 'ALL') && (
            <Button
              variant="ghost"
              size="xs"
              onClick={clearAllFilters}
              className="text-xs text-muted-foreground hover:text-foreground h-8"
            >
              Clear Filters
            </Button>
          )}
        </div>
      </div>

      {/* Enterprise Master Data Grid */}
      <SmartDataTable
        columns={columns}
        data={filteredData}
        searchKey="customer_name"
        searchPlaceholder="Filter by customer name, invoice #..."
        isLoading={loading}
        isError={Boolean(error)}
        errorTitle="Unable to load sales invoices"
        errorDescription="Could not retrieve invoices from the backend API gateway. Please verify your connection."
        onRowClick={(row) => router.push(`/invoices/${row.id}`)}
        exportFileName="Sales_Invoices"
        emptyTitle="No invoices found"
        emptyDescription={
          selectedClient || activeTab !== 'ALL'
            ? "Try resetting your filters or search terms."
            : "Get started by generating your first GST tax invoice."
        }
        emptyAction={
          <Button
            size="sm"
            onClick={() => router.push('/invoices/new')}
            className="mt-2 text-xs"
          >
            <Plus className="size-3.5 mr-1.5" />
            Create First Invoice
          </Button>
        }
        bulkActions={(selected, clear) => (
          <>
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                toast.success(`Preparing batch print for ${selected.length} invoices…`);
                clear();
              }}
              className="text-xs h-7"
            >
              <Printer className="size-3 mr-1" />
              Batch Print ({selected.length})
            </Button>
          </>
        )}
      />

      {/* Universal Print Modal */}
      {printDoc && (
        <UniversalPrintModal
          isOpen={Boolean(printDoc)}
          documentId={printDoc.id}
          documentNumber={printDoc.num}
          clientName={printDoc.clientName}
          documentType="invoices"
          onClose={() => setPrintDoc(null)}
        />
      )}

      {/* Payment Reconciliation Modal */}
      <PaymentReconcileDialog
        open={Boolean(reconcileInvoice)}
        onOpenChange={(open) => !open && setReconcileInvoice(null)}
        invoice={reconcileInvoice}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['invoices'] });
        }}
      />

      {/* GL Journal Audit Drawer */}
      <InvoiceJournalDrawer
        open={Boolean(journalInvoice)}
        onOpenChange={(open) => !open && setJournalInvoice(null)}
        invoice={journalInvoice}
      />

      {/* Post to Ledger Confirmation Dialog */}
      <AlertDialog 
        open={Boolean(postingInvoice)} 
        onOpenChange={(open) => !open && setPostingInvoice(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Post Invoice to General Ledger?</AlertDialogTitle>
            <AlertDialogDescription>
              Posting invoice <strong className="text-foreground">{postingInvoice?.invoice_number || postingInvoice?.voucher_no}</strong> will record permanent, immutable double-entry journal entries in your Trade Receivables and Output Tax ledgers.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPosting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="default"
              onClick={executePostInvoice}
              disabled={isPosting}
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              {isPosting ? 'Posting…' : 'Confirm & Post'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <Suspense fallback={
      <div className="w-full space-y-4 pb-12">
        <div className="grid grid-cols-3 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <TableSkeleton rows={8} />
      </div>
    }>
      <InvoicesContent />
    </Suspense>
  );
}
