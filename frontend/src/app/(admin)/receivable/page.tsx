"use client";
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Receipt, Search, ArrowLeft, LayoutTemplate, Plus, Landmark, Banknote, User, Phone, Mail } from 'lucide-react';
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

export default function AccountsReceivableDashboard() {
  const router = useRouter();

  // Data State
  const [invoices, setInvoices] = useState<any[]>([]);
  const [purchaseInvoices, setPurchaseInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);

  // UI State
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState('');
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);

    Promise.all([
      api.getInvoices().catch(() => []),
      api.getPurchaseInvoices().catch(() => []),
      fetch('/api/finance/payments', { headers: getHeaders() }).then(res => res.ok ? res.json() : []).catch(() => []),
      api.getCustomers().catch(() => [])
    ])
    .then(([invData, pInvData, payData, custData]) => {
      setInvoices(Array.isArray(invData) ? invData : []);
      setPurchaseInvoices(Array.isArray(pInvData) ? pInvData : []);
      setPayments(Array.isArray(payData) ? payData : []);
      setCustomers(Array.isArray(custData) ? custData : []);
      setLoading(false);
    })
    .catch(() => setLoading(false));
  }, []);

  // Aggregation for Left Pane
  const customerBalances = customers.map(cust => {
    // 1. Sales Bills (Increases Receivable)
    const custInvoices = invoices.filter(inv => (inv.customer_id || inv.party_id) === cust.id);
    const salesTotal = custInvoices.reduce((acc, curr) => acc + Number(curr.net_total || curr.gross_total || curr.grand_total || 0), 0);

    // 2. Purchase Bills (Decreases Receivable / Acts as offset)
    const custPurchases = purchaseInvoices.filter(inv => (inv.vendor_id || inv.party_id) === cust.id);
    const purchaseTotal = custPurchases.reduce((acc, curr) => acc + Number(curr.net_total || curr.gross_total || curr.grand_total || 0), 0);

    // 3. Receipts (Decreases Receivable)
    const custReceipts = payments.filter(p => p.party_id === cust.id && p.type === 'RECEIPT').reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

    // 4. Payments given to them (Increases Receivable if refund, offsets if paid)
    const custPayments = payments.filter(p => p.party_id === cust.id && p.type === 'PAYMENT').reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

    const totalDue = (salesTotal + custPayments) - (purchaseTotal + custReceipts);

    const overdueDue = custInvoices.filter(inv => inv.status === 'OVERDUE').reduce((acc, curr) => acc + Number(curr.net_total || curr.gross_total || curr.grand_total || 0), 0);
    return { ...cust, totalDue, overdueDue, invoices: custInvoices, salesTotal, purchaseTotal, custReceipts, custPayments };
  }).filter(c => c.totalDue > 0 || c.totalDue < 0);

  // Filter Left Pane
  const filteredCustomers = customerBalances.filter(c =>
    (c.legal_name || c.party_name || c.customer_name || c.name || '').toLowerCase().includes(search.toLowerCase())
  );

  // Global KPIs
  const totalReceivable = customerBalances.reduce((acc, curr) => acc + curr.totalDue, 0);

  const receiptPayments = payments.filter(p => p.type === 'RECEIPT');
  const bankReceived = receiptPayments.filter(p => p.payment_mode === 'BANK' || p.payment_mode === 'UPI' || p.payment_mode === 'CHEQUE').reduce((acc, curr) => acc + (curr.amount || 0), 0);
  const cashReceived = receiptPayments.filter(p => p.payment_mode === 'CASH').reduce((acc, curr) => acc + (curr.amount || 0), 0);

  const activeCustomer = customerBalances.find(c => c.id === activeCustomerId);

  const columns = [
    {
      key: 'customer_name',
      label: 'Customer Name',
      render: (_: unknown, cust: any) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 shrink-0 rounded-full bg-muted flex items-center justify-center text-sm font-bold text-muted-foreground">
            {(cust.customer_name || cust.party_name || 'U')[0].toUpperCase()}
          </div>
          <div>
            <div className="font-semibold text-foreground">{cust.customer_name || cust.party_name}</div>
            <div className="text-xs text-muted-foreground font-mono">{cust.id.split('-')[0]}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'invoices',
      label: 'Pending Invoices',
      align: 'center' as const,
      render: (_: unknown, cust: any) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-border text-xs font-semibold text-muted-foreground bg-muted">
          {cust.invoices.length} Invoices
        </span>
      ),
    },
    {
      key: 'contact',
      label: 'Contact',
      render: (_: unknown, cust: any) => (
        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
          {cust.contact_phone && (
            <span className="flex items-center gap-1.5"><Phone size={11} /> {cust.contact_phone}</span>
          )}
          {cust.contact_email && (
            <span className="flex items-center gap-1.5"><Mail size={11} /> {cust.contact_email}</span>
          )}
          {!cust.contact_phone && !cust.contact_email && <span>—</span>}
        </div>
      ),
    },
    {
      key: 'totalDue',
      label: 'Total Receivable',
      align: 'right' as const,
      mono: true,
      render: (_: unknown, cust: any) => (
        <div className="text-right">
          <div className={`font-bold font-mono text-sm ${cust.overdueDue > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
            ₹{cust.totalDue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          {cust.overdueDue > 0 && (
            <div className="text-[10px] font-bold uppercase text-red-400 mt-0.5">Overdue</div>
          )}
        </div>
      ),
    },
    {
      key: '_action',
      label: 'Action',
      align: 'center' as const,
      render: (_: unknown, cust: any) => (
        <PageBtn
          variant="secondary"
          size="sm"
          icon={<Plus size={13} />}
          onClick={e => { e.stopPropagation(); router.push(`/payments/new?type=RECEIPT&ref=${cust.id}`); }}
        >
          Receive Payment
        </PageBtn>
      ),
    },
  ];

  return (
    <div className={`transition-all duration-700 ease-out ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'} flex flex-col gap-6`}>

      {/* ── Page Header ── */}
      <DataPageHeader
        title="Accounts Receivable"
        description="Track customer balances, pending invoices, and incoming receipts."
        actions={
          <>
            <FormRatingBadge context="account" className="hidden sm:inline-flex" />
            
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
              onClick={() => router.push('/payments/new?type=RECEIPT')}
            >
              Receive Payment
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
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Receivable</div>
            <div className="text-2xl font-bold font-mono text-foreground">₹{totalReceivable.toLocaleString()}</div>
          </div>
        </div>
        <div className="rounded-md border border-border bg-card px-4 py-3 flex items-center gap-4">
          <div className="p-2 rounded-md bg-muted text-muted-foreground">
            <Landmark size={20} />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Received (Bank)</div>
            <div className="text-2xl font-bold font-mono text-foreground">₹{bankReceived.toLocaleString()}</div>
          </div>
        </div>
        <div className="rounded-md border border-border bg-card px-4 py-3 flex items-center gap-4">
          <div className="p-2 rounded-md bg-muted text-muted-foreground">
            <Banknote size={20} />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Received (Cash)</div>
            <div className="text-2xl font-bold font-mono text-foreground">₹{cashReceived.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* ── Search + Table ── */}
      <div className="flex flex-col gap-3">
        <div className="relative w-72">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            placeholder="Search by customer name..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-transparent pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <DataTable
          columns={columns}
          rows={filteredCustomers}
          loading={loading}
          empty={
            <EmptyState
              icon={<User size={40} />}
              title="No outstanding customers found"
              description="There are no customers with pending balances matching your search."
            />
          }
        />
      </div>
    </div>
  );
}
