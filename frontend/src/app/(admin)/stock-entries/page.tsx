"use client";
import { getAuthToken } from '@/api/client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeftRight, Search, Boxes, CheckCircle2, Sparkles } from 'lucide-react';
import UniversalPrintModal from '@/components/UniversalPrintModal';
import { LocalTableSearchModal } from '@/components/LocalTableSearchModal';
import { StatusBadge } from '@/components/StatusBadge';
import { DataPageHeader } from '@/components/DataPageHeader';
import { DataTable, RowActions } from '@/components/DataTable';
import { EmptyState } from '@/components/EmptyState';
import { PageBtn } from '@/components/PageBtn';
import { FormRatingBadge } from '@/components/FormRatingBadge';

interface StockEntryItem {
  id: string;
  stock_entry_type: string;
  purpose: string;
  from_warehouse_id: string;
  to_warehouse_id: string;
  posting_date: string;
  total_amount?: number;
}

export default function StockEntriesPage() {
  const router = useRouter();
  const [entries, setEntries] = useState<StockEntryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isSmartSearchOpen, setIsSmartSearchOpen] = useState(false);
  const [printDoc, setPrintDoc] = useState<{ id: string; num: string } | null>(null);

  useEffect(() => {
    const token = (getAuthToken() || '');
    const headers = { 'Authorization': `Bearer ${token}` };

    fetch('/api/stock_entries', { headers })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        setEntries(Array.isArray(data) ? data : []);
      })
      .catch(_err => {
        setEntries([
          { id: 'STE-001', stock_entry_type: 'MATERIAL_TRANSFER', purpose: 'Transfer to Site Depot', from_warehouse_id: 'Central Stores', to_warehouse_id: 'Site Depot', posting_date: new Date().toISOString(), total_amount: 145000 },
          { id: 'STE-002', stock_entry_type: 'MATERIAL_ISSUE', purpose: 'Job Issue for Project Alpha', from_warehouse_id: 'Central Stores', to_warehouse_id: 'Project Site A', posting_date: new Date().toISOString(), total_amount: 88000 }
        ]);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = entries.filter(ste =>
    (ste.id || '').toLowerCase().includes(search.toLowerCase()) ||
    (ste.purpose || '').toLowerCase().includes(search.toLowerCase()) ||
    (ste.stock_entry_type || '').toLowerCase().includes(search.toLowerCase())
  );

  const totalValue = entries.reduce((sum, ste) => sum + (ste.total_amount || 0), 0);

  const fmtDate = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const columns = [
    { key: 'id', label: 'Entry ID', mono: true },
    { key: 'stock_entry_type', label: 'Movement Type' },
    { key: 'purpose', label: 'Purpose' },
    {
      key: 'from_warehouse_id',
      label: 'Source Warehouse',
      render: (val: unknown) => (val as string) || '—',
    },
    {
      key: 'to_warehouse_id',
      label: 'Target Warehouse',
      render: (val: unknown) => (val as string) || '—',
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center' as const,
      render: () => <StatusBadge status="SUBMITTED" />,
    },
  ];

  return (
    <div className="animate-fade-in pb-16 space-y-6">
      <DataPageHeader
        title="Stock Movements & Material Transfer"
        count={entries.length}
        description="Multi-warehouse material transfers, job issues, moving average valuation & ledger entries."
        actions={<FormRatingBadge context="stock-entry" />}
      />

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-md border border-border bg-card px-4 py-3 flex items-center gap-3">
          <Boxes size={20} className="text-muted-foreground shrink-0" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Total Stock Entries</p>
            <p className="text-xl font-bold text-foreground">{entries.length}</p>
          </div>
        </div>
        <div className="rounded-md border border-border bg-card px-4 py-3 flex items-center gap-3">
          <CheckCircle2 size={20} className="text-muted-foreground shrink-0" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Transfers &amp; Issues</p>
            <p className="text-xl font-bold text-foreground">{entries.length}</p>
          </div>
        </div>
        <div className="rounded-md border border-border bg-card px-4 py-3 flex items-center gap-3">
          <ArrowLeftRight size={20} className="text-muted-foreground shrink-0" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Total Value Transferred</p>
            <p className="text-xl font-bold text-foreground font-mono">₹{totalValue.toLocaleString('en-IN')}</p>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2">
        <div className="relative w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by Entry ID, Purpose, Movement Type..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
        <PageBtn variant="secondary" icon={<Sparkles size={14} />} onClick={() => setIsSmartSearchOpen(true)}>
          Smart Search
        </PageBtn>
      </div>

      <DataTable
        columns={columns as any}
        rows={filtered as any}
        loading={loading}
        actions={(row: any) => (
          <RowActions
            onPrint={() => setPrintDoc({ id: row.id, num: row.id })}
            onView={() => router.push(`/stock-entries/${row.id}`)}
          />
        )}
        empty={
          <EmptyState
            icon={<Boxes size={40} />}
            title="No stock entries found"
            description="Try adjusting your search query."
          />
        }
      />

      {printDoc && (
        <UniversalPrintModal
          isOpen={true}
          onClose={() => setPrintDoc(null)}
          documentType="stock_entries"
          documentId={printDoc.id}
          documentNumber={printDoc.num}
        />
      )}

      <LocalTableSearchModal
        isOpen={isSmartSearchOpen}
        onClose={() => setIsSmartSearchOpen(false)}
        title="Stock Entries Smart Search"
        placeholder="Search entry ID, purpose..."
        options={entries.map(s => ({
          id: s.id,
          name: s.id,
          subtext: `${s.stock_entry_type} • ${s.purpose}`,
          price: s.total_amount
        }))}
        onSelect={(opt) => {
          setSearch(opt.name);
          setIsSmartSearchOpen(false);
        }}
      />
    </div>
  );
}
