"use client";
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCard, Search, ArrowLeft, LayoutTemplate, Plus, Landmark, Banknote, Building2, Phone, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, getAuthToken } from '@/api/client';
import { DataPageHeader } from '@/components/DataPageHeader';
import { DataTable } from '@/components/DataTable';
import { EmptyState } from '@/components/EmptyState';
import { PageBtn } from '@/components/PageBtn';
import { FormRatingBadge } from '@/components/FormRatingBadge';

const getHeaders = () => ({
  'Authorization': `Bearer ${(getAuthToken() || '')}`,
  'Content-Type': 'application/json',
});

export default function AccountsPayableDashboard() {
  const router = useRouter();

  // Data State
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);

  // UI State
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState('');
  const [activeVendorId, setActiveVendorId] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);

    Promise.all([
      api.getPurchaseInvoices().catch(() => []),
      fetch('/api/finance/payments', { headers: getHeaders() }).then(res => res.ok ? res.json() : []).catch(() => []),
      api.getVendors().catch(() => [])
    ])
    .then(([invData, payData, venData]) => {
      setInvoices(Array.isArray(invData) ? invData : []);
      setPayments(Array.isArray(payData) ? payData : []);
      setVendors(Array.isArray(venData) ? venData : []);
      setLoading(false);
    })
    .catch(() => setLoading(false));
  }, []);

  // Aggregation for Left Pane
  const vendorBalances = vendors.map(ven => {
    const venInvoices = invoices.filter(inv => (inv.vendor_id || inv.party_id) === ven.id);
    const totalDue = venInvoices.reduce((acc, curr) => acc + Number(curr.net_payable || curr.net_total || curr.gross_total || curr.grand_total || 0), 0);
    const overdueDue = venInvoices.filter(inv => inv.status === 'OVERDUE').reduce((acc, curr) => acc + Number(curr.net_payable || curr.net_total || curr.gross_total || curr.grand_total || 0), 0);
    return { ...ven, totalDue, overdueDue, invoices: venInvoices };
  }).filter(v => v.totalDue > 0);

  // Filter Left Pane
  const filteredVendors = vendorBalances.filter(v =>
    (v.legal_name || v.party_name || v.vendor_name || v.name || '').toLowerCase().includes(search.toLowerCase())
  );

  // Global KPIs
  const totalPayable = invoices.filter(inv => inv.status !== 'PAID').reduce((acc, curr) => acc + Number(curr.net_payable || curr.net_total || curr.gross_total || curr.grand_total || 0), 0);

  const sentPayments = payments.filter(p => p.type === 'PAYMENT');
  const bankPaid = sentPayments.filter(p => p.payment_mode === 'BANK' || p.payment_mode === 'UPI' || p.payment_mode === 'CHEQUE').reduce((acc, curr) => acc + (curr.amount || 0), 0);
  const cashPaid = sentPayments.filter(p => p.payment_mode === 'CASH').reduce((acc, curr) => acc + (curr.amount || 0), 0);

  const activeVendor = vendorBalances.find(v => v.id === activeVendorId);

  const columns = [
    {
      key: 'vendor_name',
      label: 'Vendor Name',
      render: (_: unknown, ven: any) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 shrink-0 rounded-full bg-muted flex items-center justify-center text-sm font-bold text-muted-foreground">
            {(ven.vendor_name || ven.party_name || 'U')[0].toUpperCase()}
          </div>
          <div>
            <div className="font-semibold text-foreground">{ven.vendor_name || ven.party_name}</div>
            <div className="text-xs text-muted-foreground font-mono">{ven.id.split('-')[0]}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'invoices',
      label: 'Pending Bills',
      align: 'center' as const,
      render: (_: unknown, ven: any) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-border text-xs font-semibold text-muted-foreground bg-muted">
          {ven.invoices.length} Bills
        </span>
      ),
    },
    {
      key: 'contact',
      label: 'Contact',
      render: (_: unknown, ven: any) => (
        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
          {ven.contact_phone && (
            <span className="flex items-center gap-1.5"><Phone size={11} /> {ven.contact_phone}</span>
          )}
          {ven.contact_email && (
            <span className="flex items-center gap-1.5"><Mail size={11} /> {ven.contact_email}</span>
          )}
          {!ven.contact_phone && !ven.contact_email && <span>—</span>}
        </div>
      ),
    },
    {
      key: 'totalDue',
      label: 'Total Outstanding',
      align: 'right' as const,
      mono: true,
      render: (_: unknown, ven: any) => (
        <div className="text-right">
          <div className={`font-bold font-mono text-sm ${ven.overdueDue > 0 ? 'text-red-400' : 'text-foreground'}`}>
            ₹{ven.totalDue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          {ven.overdueDue > 0 && (
            <div className="text-[10px] font-bold uppercase text-red-400 mt-0.5">Overdue</div>
          )}
        </div>
      ),
    },
    {
      key: '_action',
      label: 'Action',
      align: 'center' as const,
      render: (_: unknown, ven: any) => (
        <PageBtn
          variant="secondary"
          size="sm"
          icon={<Plus size={13} />}
          onClick={e => { e.stopPropagation(); router.push(`/payments/new?type=PAYMENT&ref=${ven.id}`); }}
        >
          Pay Vendor
        </PageBtn>
      ),
    },
  ];

  return (
    <div className={`transition-all duration-700 ease-out ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'} flex flex-col gap-6`}>

      {/* ── Page Header ── */}
      <DataPageHeader
        title="Accounts Payable"
        description="Manage vendor balances, pending bills, and outgoing payments."
        actions={
          <>
            <FormRatingBadge context="payment" className="hidden sm:inline-flex" />
            
            <PageBtn
              variant="ghost"
              icon={<ArrowLeft size={15} />}
              onClick={() => router.push('/accounting')}
            >
              Back to Dashboard
            </PageBtn>
            <PageBtn
              variant="primary"
              icon={<Plus size={16} />}
              onClick={() => router.push('/payments/new?type=PAYMENT')}
            >
              Make Payment
            </PageBtn>
          </>
        }
      />

      {/* ── KPI Summary Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-md border border-border bg-card px-4 py-3 flex items-center gap-4">
          <div className="p-2 rounded-md bg-muted text-muted-foreground">
            <LayoutTemplate size={20} />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Outstanding</div>
            <div className="text-2xl font-bold font-mono text-foreground">₹{totalPayable.toLocaleString()}</div>
          </div>
        </div>
        <div className="rounded-md border border-border bg-card px-4 py-3 flex items-center gap-4">
          <div className="p-2 rounded-md bg-muted text-muted-foreground">
            <Landmark size={20} />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Paid via Bank</div>
            <div className="text-2xl font-bold font-mono text-foreground">₹{bankPaid.toLocaleString()}</div>
          </div>
        </div>
        <div className="rounded-md border border-border bg-card px-4 py-3 flex items-center gap-4">
          <div className="p-2 rounded-md bg-muted text-muted-foreground">
            <Banknote size={20} />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Paid via Cash</div>
            <div className="text-2xl font-bold font-mono text-foreground">₹{cashPaid.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* ── Search + Table ── */}
      <div className="flex flex-col gap-3">
        <div className="relative w-72">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            placeholder="Search by vendor name..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-transparent pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <DataTable
          columns={columns}
          rows={filteredVendors}
          loading={loading}
          empty={
            <EmptyState
              icon={<Building2 size={40} />}
              title="No outstanding vendors found"
              description="There are no vendors with pending balances matching your search."
            />
          }
        />
      </div>
    </div>
  );
}
