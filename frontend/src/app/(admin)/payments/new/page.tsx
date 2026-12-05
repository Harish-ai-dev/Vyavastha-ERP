"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';
import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Save, Search, Building2, BookOpen, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, getAuthToken } from '@/api/client';
import { LocalTableSearchModal } from '@/components/LocalTableSearchModal';
import { CustomDatePickerModal } from '@/components/CustomDatePickerModal';
import { DataPageHeader } from '@/components/DataPageHeader';
import { PageBtn } from '@/components/PageBtn';

const getHeaders = () => ({
  'Authorization': `Bearer ${(getAuthToken() || '')}`,
  'Content-Type': 'application/json',
});

interface Party {
  id: string;
  name: string;
  subtext: string;
}

function VoucherEntryForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeParam = (searchParams.get('type') || 'RECEIPT') as 'RECEIPT' | 'PAYMENT';
  const isReceipt = typeParam === 'RECEIPT';
  
  // Data Options
  const [parties, setParties] = useState<Party[]>([]);
  const [ledgers, setLedgers] = useState<any[]>([]);
  
  // UI State
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPartySearchOpen, setIsPartySearchOpen] = useState(false);
  const [isLedgerSearchOpen, setIsLedgerSearchOpen] = useState(false);
  const [isPaymentModeSearchOpen, setIsPaymentModeSearchOpen] = useState(false);
  const [isDateSearchOpen, setIsDateSearchOpen] = useState(false);

  // Form State
  const [voucherNumber, setVoucherNumber] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [partyId, setPartyId] = useState('');
  const [partyName, setPartyName] = useState('');
  const [bankAccountId, setBankAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('BANK');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    const prefix = isReceipt ? 'RCPT' : 'PAY';
    const random = Math.floor(1000 + Math.random() * 9000);
    const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    setVoucherNumber(`${prefix}-${dateStr}-${random}`);
    
    const customerPromise = api.getCustomers();
    const vendorPromise = api.getVendors();
    const ledgerPromise = fetch('/api/finance/ledger', { headers: getHeaders() }).then(r => r.ok ? r.json() : []);
    
    Promise.all([customerPromise.catch(() => []), vendorPromise.catch(() => []), ledgerPromise])
      .then(([cData, vData, lData]) => {
        const allParties = [...(Array.isArray(cData) ? cData : []), ...(Array.isArray(vData) ? vData : [])];
        const mappedParties = allParties.map((p: any) => ({
          id: p.id,
          name: p.party_name || p.customer_name || p.vendor_name,
          subtext: p.gstin || 'Unregistered'
        }));
        setParties(mappedParties);
        
        const refParam = searchParams.get('ref');
        if (refParam) {
          const match = mappedParties.find(x => x.id === refParam);
          if (match) {
            setPartyId(match.id);
            setPartyName(match.name);
          }
        }
        
        const bankCashLedgers = (Array.isArray(lData) ? lData : [])
          .filter((l: any) =>
            String(l.account_type || '').toUpperCase() === 'ASSET' &&
            ((l.name || '').toLowerCase().includes('bank') || (l.name || '').toLowerCase().includes('cash'))
          )
          .map((l: any) => ({ ...l, id: l.id || l.account_id }));
        setLedgers(bankCashLedgers);
        if (bankCashLedgers.length > 0) {
          setBankAccountId(bankCashLedgers[0].id);
        }
        
        setLoading(false);
      });
  }, [isReceipt, searchParams]);

  const selectedLedger = ledgers.find(l => l.id === bankAccountId);
  const isCashLedger = (selectedLedger?.name || '').toLowerCase().includes('cash');

  useEffect(() => {
    if (isCashLedger) {
      setPaymentMode('CASH');
      setReferenceNumber('');
    } else if (paymentMode === 'CASH') {
      setPaymentMode('BANK');
    }
  }, [isCashLedger]);

  const handleSave = async () => {
    if (!partyId) { return toast.error(`Please select a ${isReceipt ? 'Customer' : 'Vendor'}`); }
    if (!bankAccountId) { return toast.error('Please select a Bank / Cash Account'); }
    if (!amount || Number(amount) <= 0) { return toast.error('Please enter a valid amount'); }
    if (!voucherNumber) { return toast.error('Voucher number is required'); }

    setSaving(true);
    const payload = {
      voucher_number: voucherNumber,
      voucher_type: typeParam,
      party_id: partyId,
      bank_account_id: bankAccountId,
      amount: Number(amount),
      payment_mode: paymentMode,
      reference_number: referenceNumber,
      invoice_id: null,
      date: new Date(date).toISOString(),
      notes: notes,
      status: "POSTED"
    };

    try {
      const res = await fetch('/api/finance/payments', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Failed to post voucher');
      }
      
      toast.success(`${isReceipt ? 'Receipt' : 'Payment'} Voucher Saved Successfully!`);
      router.push(isReceipt ? '/receivable' : '/payable');
    } catch (e: any) {
      toast.error(e.message || 'An error occurred while saving.');
    } finally {
      setSaving(false);
    }
  };

  // Hotkey simulation (Ctrl+S)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">
        Loading voucher form...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Header */}
      <DataPageHeader
        title={isReceipt ? 'New Receipt Voucher' : 'New Payment Voucher'}
        description="Record a financial settlement transaction into your books."
        actions={
          <div className="flex items-center gap-2">
            <FormRatingBadge context="payment" />
            <PageBtn
              variant="ghost"
              icon={<ArrowLeft size={14} />}
              onClick={() => router.back()}
            >
              Back
            </PageBtn>
            <PageBtn
              variant="primary"
              icon={<Save size={14} />}
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? 'Posting…' : 'Post Voucher (Ctrl+S)'}
            </PageBtn>
          </div>
        }
      />

      {/* Meta Box */}
      <div className="rounded-lg border border-border bg-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 pb-4 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Voucher Details</h2>
            <span className="text-xs text-muted-foreground">Generated voucher reference and timing</span>
          </div>

          <div className="flex flex-col sm:items-end">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              {isReceipt ? 'Amount Received' : 'Amount Paid'}
            </span>
            <div className="flex items-center gap-1.5 font-mono">
              <span className={`text-xl font-bold ${isReceipt ? "text-emerald-500" : "text-sky-500"}`}>₹</span>
              <input 
                type="number" 
                autoComplete="off"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0.00"
                className="h-10 w-44 rounded-md border border-input bg-transparent px-3 text-right font-mono text-xl font-bold text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 block">Voucher No.</label>
            <input 
              type="text" 
              autoComplete="off" 
              value={voucherNumber} 
              readOnly 
              className="h-9 w-full rounded-md border border-input bg-muted/30 px-3 text-xs font-mono text-muted-foreground cursor-not-allowed" 
            />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 block">Voucher Date</label>
            <button
              type="button"
              onClick={() => setIsDateSearchOpen(true)}
              className="flex items-center justify-between w-full h-9 px-3 rounded-md border border-input bg-transparent hover:bg-muted/50 text-left text-xs transition-colors"
            >
              <span className="text-foreground">
                {date ? new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Select Date…'}
              </span>
              <Search size={14} className="text-muted-foreground" />
            </button>
          </div>
        </div>
      </div>

      {/* Account Details Box */}
      <div className="rounded-lg border border-border bg-card p-5 space-y-5">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Building2 size={16} className="text-primary" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Accounts Involved</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Party Account</label>
              <button
                type="button"
                onClick={() => setIsPartySearchOpen(true)}
                className="flex items-center justify-between w-full h-9 px-3 rounded-md border border-input bg-transparent hover:bg-muted/50 text-left text-xs transition-colors"
              >
                <span className={partyName ? "text-foreground font-medium" : "text-muted-foreground"}>
                  {partyName || `Search Customer / Vendor…`}
                </span>
                <Search size={14} className="text-muted-foreground" />
              </button>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                {isReceipt ? 'Deposit To (Ledger)' : 'Pay From (Ledger)'}
              </label>
              <button
                type="button"
                onClick={() => setIsLedgerSearchOpen(true)}
                className="flex items-center justify-between w-full h-9 px-3 rounded-md border border-input bg-transparent hover:bg-muted/50 text-left text-xs transition-colors"
              >
                <span className={bankAccountId ? "text-foreground font-medium" : "text-muted-foreground"}>
                  {ledgers.find(l => l.id === bankAccountId)?.name || `Select Bank/Cash Account…`}
                </span>
                <Search size={14} className="text-muted-foreground" />
              </button>
            </div>
          </div>
        </div>

        {!isCashLedger && (
          <div className="border-t border-border pt-4">
            <div className="flex items-center gap-2 mb-3">
              <CreditCard size={16} className="text-primary" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Settlement Details</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Payment Mode</label>
                <button
                  type="button"
                  onClick={() => setIsPaymentModeSearchOpen(true)}
                  className="flex items-center justify-between w-full h-9 px-3 rounded-md border border-input bg-transparent hover:bg-muted/50 text-left text-xs transition-colors"
                >
                  <span className="text-foreground font-medium">
                    {paymentMode === 'BANK' ? 'Bank Transfer (NEFT/RTGS/IMPS)' : paymentMode === 'UPI' ? 'UPI / Wallet' : 'Cheque'}
                  </span>
                  <Search size={14} className="text-muted-foreground" />
                </button>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                  {paymentMode === 'CHEQUE' ? 'Cheque No.' : 'UTR / Transaction Ref No.'}
                </label>
                <input 
                  type="text" 
                  autoComplete="off"
                  value={referenceNumber}
                  onChange={e => setReferenceNumber(e.target.value)}
                  placeholder={paymentMode === 'CHEQUE' ? "Enter 6-digit Cheque No" : "Enter UTR or Ref No"}
                  className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-xs text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
            </div>
          </div>
        )}

        <div className="border-t border-border pt-4">
          <div className="flex items-center gap-2 mb-3">
            <BookOpen size={16} className="text-primary" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Narration</h3>
          </div>
          <input 
            type="text"
            autoComplete="off"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Being payment received/made towards…"
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-xs text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>
      </div>

      <LocalTableSearchModal
        isOpen={isPartySearchOpen}
        onClose={() => setIsPartySearchOpen(false)}
        title="Select Party Account"
        placeholder="Search by name, gstin..."
        options={parties}
        onSelect={(opt) => {
          setPartyId(opt.id);
          setPartyName(opt.name);
          setIsPartySearchOpen(false);
        }}
      />
      
      <LocalTableSearchModal
        isOpen={isLedgerSearchOpen}
        onClose={() => setIsLedgerSearchOpen(false)}
        title={`Select ${isReceipt ? 'Deposit' : 'Payment'} Ledger`}
        placeholder="Search bank or cash accounts..."
        options={ledgers.map(l => ({ id: l.id, name: l.name, subtext: l.account_type }))}
        onSelect={(opt) => {
          setBankAccountId(opt.id);
          setIsLedgerSearchOpen(false);
        }}
      />
      
      <LocalTableSearchModal
        isOpen={isPaymentModeSearchOpen}
        onClose={() => setIsPaymentModeSearchOpen(false)}
        title="Select Payment Mode"
        placeholder="Search mode..."
        options={[
          { id: 'BANK', name: 'Bank Transfer (NEFT/RTGS/IMPS)', subtext: 'Electronic Transfer' },
          { id: 'UPI', name: 'UPI / Wallet', subtext: 'Digital Payment' },
          { id: 'CHEQUE', name: 'Cheque', subtext: 'Physical Cheque' }
        ]}
        onSelect={(opt) => {
          setPaymentMode(opt.id);
          setIsPaymentModeSearchOpen(false);
        }}
      />
      <CustomDatePickerModal
        isOpen={isDateSearchOpen}
        onClose={() => setIsDateSearchOpen(false)}
        onSelect={setDate}
        currentDate={date}
        title="Select Voucher Date"
      />
    </div>
  );
}

export default function VoucherEntryPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted-foreground">Loading payment voucher...</div>}>
      <VoucherEntryForm />
    </Suspense>
  );
}
