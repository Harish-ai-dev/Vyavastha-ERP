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
  IndianRupee, 
  X, 
  Printer, 
  Eye, 
  Edit3, 
  Building2, 
  Share2, 
  ArrowRightCircle, 
  Layers,
  TrendingUp,
  AlertCircle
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
import { FormRatingBadge } from '@/components/FormRatingBadge';

type StatusTab = 'ALL' | 'DRAFT' | 'SENT' | 'VIEWED' | 'NEGOTIATION' | 'ACCEPTED' | 'CONVERTED' | 'DECLINED';

const VALID_STAGES: StatusTab[] = ['ALL', 'DRAFT', 'SENT', 'VIEWED', 'NEGOTIATION', 'ACCEPTED', 'CONVERTED', 'DECLINED'];

const STAGE_CONFIG: Record<string, { label: string; step: number; desc: string; badgeCls: string }> = {
  DRAFT: { label: 'Draft', step: 1, desc: 'Scope & BOQ', badgeCls: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20' },
  SENT: { label: 'Sent', step: 2, desc: 'Shared with Client', badgeCls: 'bg-sky-500/10 text-sky-400 border-sky-500/20' },
  VIEWED: { label: 'Viewed', step: 3, desc: 'Client Reviewed', badgeCls: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' },
  NEGOTIATION: { label: 'Negotiation', step: 4, desc: 'Revisions & Terms', badgeCls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  ACCEPTED: { label: 'Accepted', step: 5, desc: 'Commercial Approval', badgeCls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  CONVERTED: { label: 'Converted', step: 6, desc: 'GST Invoice Issued', badgeCls: 'bg-teal-500/10 text-teal-400 border-teal-500/20' },
  DECLINED: { label: 'Declined', step: 7, desc: 'Closed / Rejected', badgeCls: 'bg-rose-500/10 text-rose-400 border-rose-500/20' },
};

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

const shareOnWhatsApp = (quote: any) => {
  const num = quote.quotation_number || quote.quote_number || `QT-${quote.id}`;
  const party = quote.party_name || quote.customer_name || 'Client';
  const amt = fmtAmt(quote.grand_total || quote.total_amount || 0);
  const date = fmtDate(quote.quotation_date || quote.created_at);
  const msg = encodeURIComponent(
    `Dear ${party},\n\nPlease find our commercial quotation *${num}* dated ${date} for *${amt}*.\n\nPlease review and let us know if you require any adjustments.\n\nThank you,\nSales Team`
  );
  window.open(`https://wa.me/?text=${msg}`, '_blank');
};

function QuotationsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const paramTab = searchParams.get('status')?.toUpperCase();
  const initialTab: StatusTab = (paramTab && VALID_STAGES.includes(paramTab as StatusTab)) 
    ? (paramTab as StatusTab) 
    : 'ALL';

  const [activeTab, setActiveTabState] = useState<StatusTab>(initialTab);
  const [selectedClient, setSelectedClientState] = useState(searchParams.get('client') || '');
  const [printDoc, setPrintDoc] = useState<{ id: string; num: string; clientName?: string } | null>(null);
  const [convertQuote, setConvertQuote] = useState<any | null>(null);
  const [isConverting, setIsConverting] = useState<boolean>(false);

  useEffect(() => {
    const currentTab = searchParams.get('status')?.toUpperCase() || 'ALL';
    if (VALID_STAGES.includes(currentTab as StatusTab)) {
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

  // Fetch Quotes
  const { data: rawQuotes, isLoading: loading } = useQuery({
    queryKey: ['quotations'],
    queryFn: () => api.getQuotations({ limit: 500 }),
  });

  // Fetch Live Pipeline Metrics (Zero Mock Data)
  const { data: pipelineMetrics } = useQuery({
    queryKey: ['quotations-metrics'],
    queryFn: () => api.getQuotationMetrics(),
  });

  const handleStageUpdate = async (quoteId: string, newStage: string) => {
    const toastId = toast.loading(`Moving to ${newStage}…`);
    try {
      await api.updateQuotationStage(quoteId, newStage);
      toast.success(`Quotation updated to ${newStage}`, { id: toastId });
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      queryClient.invalidateQueries({ queryKey: ['quotations-metrics'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to update quotation stage', { id: toastId });
    }
  };

  const quotations: any[] = useMemo(() => (Array.isArray(rawQuotes) ? rawQuotes : []), [rawQuotes]);

  // Fetch Clients
  const { data: rawCustomers } = useQuery({
    queryKey: ['customers'],
    queryFn: () => api.getCustomers(),
  });
  const customers: any[] = useMemo(() => (Array.isArray(rawCustomers) ? rawCustomers : []), [rawCustomers]);

  // Execute Convert
  const executeConvertToInvoice = async () => {
    if (!convertQuote) return;
    setIsConverting(true);
    const toastId = toast.loading('Converting quotation to commercial invoice…');
    try {
      const inv: any = await api.convertQuotationToInvoice(String(convertQuote.id));
      toast.success(`Converted to Tax Invoice #${inv?.invoice_number || ''}`, { id: toastId });
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      setConvertQuote(null);
      if (inv?.id) {
        router.push(`/invoices/${inv.id}`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to convert quotation', { id: toastId });
    } finally {
      setIsConverting(false);
    }
  };

  // Metrics
  const metrics = useMemo(() => {
    let totalGross = 0;
    let convertedGross = 0;
    let convertedCount = 0;
    let acceptedGross = 0;
    let acceptedCount = 0;
    let draftCount = 0;

    for (const q of quotations) {
      const amt = Number(q.grand_total || q.total_amount || 0);
      totalGross += amt;

      const st = (q.status || 'DRAFT').toUpperCase();
      if (st === 'CONVERTED' || q.converted_invoice_id) {
        convertedCount += 1;
        convertedGross += amt;
      } else if (st === 'ACCEPTED' || st === 'APPROVED') {
        acceptedCount += 1;
        acceptedGross += amt;
      } else if (st === 'DRAFT') {
        draftCount += 1;
      }
    }

    const conversionRate = totalGross > 0 ? Math.round((convertedGross / totalGross) * 100) : 0;

    return {
      totalCount: quotations.length,
      totalGross,
      convertedCount,
      convertedGross,
      acceptedCount,
      acceptedGross,
      draftCount,
      conversionRate,
    };
  }, [quotations]);

  // Filtered
  const filteredData = useMemo(() => {
    return quotations.filter(q => {
      const status = (q.status || 'DRAFT').toUpperCase();

      if (activeTab !== 'ALL') {
        if (activeTab === 'ACCEPTED' && (status === 'ACCEPTED' || status === 'APPROVED')) {
          // matched accepted
        } else if (activeTab === 'CONVERTED' && (status === 'CONVERTED' || q.converted_invoice_id)) {
          // matched converted
        } else if (status !== activeTab) {
          return false;
        }
      }

      if (selectedClient) {
        const qClientId = String(q.party_id || q.customer_id || '');
        const qClientName = String(q.party_name || q.customer_name || '').toLowerCase();
        if (qClientId !== selectedClient && !qClientName.includes(selectedClient.toLowerCase())) {
          return false;
        }
      }

      return true;
    });
  }, [quotations, activeTab, selectedClient]);

  // Table Columns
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
      accessorKey: "quotation_number",
      header: "Quotation #",
      cell: ({ row }) => {
        const q = row.original;
        const num = q.quotation_number || q.quote_number || `QT-${q.id}`;
        return (
          <div className="flex flex-col">
            <span className="font-mono font-semibold text-primary text-[13px] hover:underline cursor-pointer">
              {num}
            </span>
            {q.reference_no && (
              <span className="text-[10px] text-muted-foreground font-mono">
                Ref: {q.reference_no}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "party_name",
      header: "Client / Prospect",
      cell: ({ row }) => {
        const q = row.original;
        const name = q.party_name || q.customer_name || "Unknown Client";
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
              {q.scope_of_work && (
                <span className="text-[10px] text-muted-foreground block truncate">
                  {q.scope_of_work}
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "quotation_date",
      header: "Date",
      cell: ({ row }) => {
        const d = row.original.quotation_date || row.original.created_at;
        return (
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {fmtDate(d)}
          </span>
        );
      },
    },
    {
      accessorKey: "valid_until",
      header: "Valid Until",
      cell: ({ row }) => {
        const d = row.original.valid_until;
        return (
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {fmtDate(d)}
          </span>
        );
      },
    },
    {
      accessorKey: "grand_total",
      header: () => <div className="text-right">Estimate Total</div>,
      cell: ({ row }) => {
        const amt = row.original.grand_total || row.original.total_amount || 0;
        return (
          <div className="text-right font-mono font-semibold text-foreground text-xs whitespace-nowrap">
            {fmtAmt(amt)}
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: () => <div className="text-center">Commercial Stage</div>,
      cell: ({ row }) => {
        const q = row.original;
        const st = (q.status || 'DRAFT').toUpperCase();
        return (
          <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <StatusBadge status={st} />
            <select
              value={st}
              onChange={(e) => handleStageUpdate(String(q.id), e.target.value)}
              className="h-6 text-[10px] font-mono rounded border border-border bg-card/60 px-1 text-muted-foreground hover:text-foreground focus:ring-1 focus:ring-ring cursor-pointer"
              title="Transition commercial stage"
            >
              <option value="DRAFT">Draft</option>
              <option value="SENT">Sent</option>
              <option value="VIEWED">Viewed</option>
              <option value="NEGOTIATION">Negotiation</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="CONVERTED">Converted</option>
              <option value="DECLINED">Declined</option>
            </select>
          </div>
        );
      },
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      enableSorting: false,
      cell: ({ row }) => {
        const q = row.original;
        const st = (q.status || 'DRAFT').toUpperCase();
        const quoteNo = q.quotation_number || q.quote_number || `QT-${q.id}`;
        const isConverted = st === 'CONVERTED' || Boolean(q.converted_invoice_id);

        return (
          <div 
            className="flex items-center justify-end gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {/* View / Edit */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={() => router.push(`/quotations/${q.id}`)}
              title="View Quotation"
              className="size-7 text-muted-foreground hover:text-foreground"
            >
              <Eye className="size-3.5" />
            </Button>

            {/* Print Official PDF */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={() => setPrintDoc({ id: String(q.id), num: String(quoteNo), clientName: q.client_name || q.customer_name })}
              title="Print Quotation"
              className="size-7 text-muted-foreground hover:text-foreground"
            >
              <Printer className="size-3.5" />
            </Button>

            {/* One-Click Convert to Invoice */}
            {!isConverted && (
              <Button
                variant="outline"
                size="icon-xs"
                onClick={() => setConvertQuote(q)}
                title="Convert to Sales Tax Invoice"
                className="size-7 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 border-emerald-500/30"
              >
                <ArrowRightCircle className="size-3.5" />
              </Button>
            )}

            {/* WhatsApp Share */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={() => shareOnWhatsApp(q)}
              title="Share Quote on WhatsApp"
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
    <div className="w-full space-y-4 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Commercial Quotations
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              GST Rule 46 Compliant
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Track multi-stage Indian ERP proposal lifecycles, Bill of Quantities (BOQ), and seamless GST tax invoice conversion.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <FormRatingBadge context="quotation" className="hidden sm:inline-flex" />
          <Button
            variant="default"
            size="sm"
            onClick={() => router.push('/quotations/new')}
            className="h-9 px-3.5 text-xs font-semibold shadow-xs"
          >
            <Plus className="size-4 mr-1.5" />
            New Quotation
          </Button>
        </div>
      </div>

      {/* Top Level Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card/90 backdrop-blur-xs p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Pipeline Volume</span>
            <div className="size-7 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center">
              <FileText className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-bold font-mono text-foreground">
              {metrics.totalCount}
            </span>
            <span className="text-xs text-muted-foreground">Proposals</span>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            Pipeline Value: <strong className="text-foreground">{fmtCurrencyShort(metrics.totalGross)}</strong>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card/90 backdrop-blur-xs p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Conversion Success</span>
            <div className="size-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <TrendingUp className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-bold font-mono text-emerald-400">
              {fmtCurrencyShort(metrics.convertedGross)}
            </span>
            <Badge variant="success" size="sm">
              {metrics.conversionRate}% Won
            </Badge>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {metrics.convertedCount} converted to confirmed invoices
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card/90 backdrop-blur-xs p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Accepted / Ready to Invoice</span>
            <div className="size-7 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
              <Clock className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-bold font-mono text-foreground">
              {fmtCurrencyShort(metrics.acceptedGross)}
            </span>
            <Badge variant="warning" size="sm">
              {metrics.acceptedCount} Ready
            </Badge>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            Commercial terms agreed; awaiting invoice issue
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card/90 backdrop-blur-xs p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Vyavastha Security & Integrity</span>
            <div className="size-7 rounded-lg bg-teal-500/10 border border-teal-500/20 text-teal-400 flex items-center justify-center">
              <Layers className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-base sm:text-lg font-bold font-mono text-foreground truncate">
              AES-256 Wall
            </span>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            Cryptographic verification & live audit trail
          </div>
        </div>
      </div>

      {/* Filter Toolbar & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-border pb-3 pt-1">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <Button
            variant={activeTab === 'ALL' ? 'default' : 'outline'}
            size="xs"
            onClick={() => handleTabChange('ALL')}
            className="text-xs font-medium h-8"
          >
            All Proposals ({quotations.length})
          </Button>
          {activeTab !== 'ALL' && (
            <Badge variant="outline" className="text-xs font-mono py-1 px-2.5 border-primary/30 bg-primary/10 text-primary">
              Filtered: {activeTab} ({filteredData.length})
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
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
          {(selectedClient || activeTab !== 'ALL') && (
            <Button
              variant="ghost"
              size="xs"
              onClick={clearAllFilters}
              className="text-xs text-muted-foreground hover:text-foreground h-8"
            >
              Reset Filters
            </Button>
          )}
        </div>
      </div>

      {/* Master Data Grid */}
      <SmartDataTable
        columns={columns}
        data={filteredData}
        searchKey="party_name"
        searchPlaceholder="Filter by client name, quotation #..."
        isLoading={loading}
        onRowClick={(row) => router.push(`/quotations/${row.id}`)}
        exportFileName="Quotations"
        emptyTitle="No quotations found"
        emptyDescription={
          selectedClient || activeTab !== 'ALL'
            ? "Try adjusting your filters or search terms."
            : "Create your first professional quotation or estimate."
        }
        emptyAction={
          <Button
            size="sm"
            onClick={() => router.push('/quotations/new')}
            className="mt-2 text-xs"
          >
            <Plus className="size-3.5 mr-1.5" />
            Create Quotation
          </Button>
        }
      />

      {/* Universal Print Modal */}
      {printDoc && (
        <UniversalPrintModal
          isOpen={Boolean(printDoc)}
          documentId={printDoc.id}
          documentNumber={printDoc.num}
          clientName={printDoc.clientName}
          documentType="quotations"
          onClose={() => setPrintDoc(null)}
        />
      )}

      {/* Convert to Invoice Confirmation Dialog */}
      <AlertDialog 
        open={Boolean(convertQuote)} 
        onOpenChange={(open) => !open && setConvertQuote(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Convert Quotation to Tax Invoice?</AlertDialogTitle>
            <AlertDialogDescription>
              Converting <strong className="text-foreground">{convertQuote?.quotation_number || `QT-${convertQuote?.id}`}</strong> will create a new commercial tax invoice with the exact line items, tax computations, and customer details, then mark this quotation as Won/Converted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isConverting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="default"
              onClick={executeConvertToInvoice}
              disabled={isConverting}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              {isConverting ? 'Converting…' : 'Confirm Conversion'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function QuotationsPage() {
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
      <QuotationsContent />
    </Suspense>
  );
}
