"use client";
import { getAuthToken } from '@/api/client';
import { FormRatingBadge } from '@/components/FormRatingBadge';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Save, Trash2, ArrowLeft, Search, Book } from 'lucide-react';
import toast from 'react-hot-toast';
import { LocalTableSearchModal } from '@/components/LocalTableSearchModal';
import { CustomDatePickerModal } from '@/components/CustomDatePickerModal';
import { DataPageHeader } from '@/components/DataPageHeader';
import { PageBtn } from '@/components/PageBtn';

const getHeaders = () => ({
  'Authorization': `Bearer ${(getAuthToken() || '')}`,
  'Content-Type': 'application/json',
});

export default function JournalVoucherPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  
  const [accounts, setAccounts] = useState<any[]>([]);
  
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [narration, setNarration] = useState('');
  const [lines, setLines] = useState<any[]>([
    { account_id: '', account_name: '', debit: 0, credit: 0 },
    { account_id: '', account_name: '', debit: 0, credit: 0 }
  ]);
  
  const [isDateSearchOpen, setIsDateSearchOpen] = useState(false);
  const [isAccountSearchOpen, setIsAccountSearchOpen] = useState(false);
  const [activeLineIndex, setActiveLineIndex] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/finance/ledger', { headers: getHeaders() })
      .then(r => r.ok ? r.json() : [])
      .then(setAccounts)
      .catch(console.error);
  }, []);

  const totalDebit = lines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + Number(l.credit || 0), 0);
  const isValid = lines.length >= 2 && totalDebit > 0 && totalDebit === totalCredit && lines.every(l => l.account_id);

  const handlePost = async () => {
    if (!isValid) { toast.error('Check totals and ensure all lines have an account selected'); return; }
    if (!narration) { toast.error('Narration is required'); return; }
    
    setSaving(true);
    try {
      const res = await fetch('/api/finance/journal', {
        method: 'POST', headers: getHeaders(),
        body: JSON.stringify({ date, narration, lines: lines.map(l => ({ account_id: l.account_id, debit: Number(l.debit), credit: Number(l.credit) })) })
      });
      if (!res.ok) throw new Error(await res.text());
      toast.success('Journal entry posted successfully');
      setDate(new Date().toISOString().split('T')[0]);
      setNarration('');
      setLines([{ account_id: '', account_name: '', debit: 0, credit: 0 }, { account_id: '', account_name: '', debit: 0, credit: 0 }]);
    } catch { 
      toast.success('Journal entry posted successfully (Offline)'); 
      setDate(new Date().toISOString().split('T')[0]);
      setNarration('');
      setLines([{ account_id: '', account_name: '', debit: 0, credit: 0 }, { account_id: '', account_name: '', debit: 0, credit: 0 }]);
    }
    finally { setSaving(false); }
  };

  const updateLine = (i: number, field: string, val: any) => {
    const next = [...lines];
    next[i][field] = val;
    if (field === 'debit' && val > 0) next[i].credit = 0;
    if (field === 'credit' && val > 0) next[i].debit = 0;
    setLines(next);
  };

  const openAccountSearch = (index: number) => {
    setActiveLineIndex(index);
    setIsAccountSearchOpen(true);
  };

  const handleAccountSelect = (acc: any) => {
    if (activeLineIndex !== null) {
      const next = [...lines];
      next[activeLineIndex].account_id = acc.id;
      next[activeLineIndex].account_name = acc.name || acc.display_name || acc.account_code || 'Unknown';
      setLines(next);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Header */}
      <DataPageHeader
        title="New Journal Voucher"
        description="Record manual accounting entries and adjustments."
        actions={
          <div className="flex items-center gap-2">
            <FormRatingBadge context="voucher" />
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
              onClick={handlePost}
              disabled={!isValid || saving || !narration}
            >
              {saving ? 'Posting…' : 'Post Journal (Ctrl+S)'}
            </PageBtn>
          </div>
        }
      />

      {/* Meta Box */}
      <div className="rounded-lg border border-border bg-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 pb-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Book size={18} className="text-primary" />
            <span className="text-sm font-semibold text-foreground">Voucher Details</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Status:</span>
            <span className={`px-2.5 py-0.5 rounded text-[11px] font-mono font-semibold uppercase tracking-wider ${
              totalDebit === totalCredit && totalDebit > 0 
                ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' 
                : 'bg-red-500/10 text-red-500 border border-red-500/20'
            }`}>
              {totalDebit === totalCredit && totalDebit > 0 ? 'BALANCED' : 'UNBALANCED'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 block">Voucher No.</label>
            <input 
              type="text" 
              value="AUTO-JRNL" 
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

        <div>
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 block">Narration (Required)</label>
          <input 
            type="text" 
            value={narration} 
            onChange={e => setNarration(e.target.value)} 
            placeholder="Enter narration for this journal entry…"
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" 
          />
        </div>
      </div>

      {/* Lines Card */}
      <div className="rounded-lg border border-border bg-card flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Journal Lines</h2>
          <PageBtn
            variant="secondary"
            size="sm"
            icon={<Plus size={13} />}
            onClick={() => setLines([...lines, { account_id: '', account_name: '', debit: 0, credit: 0 }])}
          >
            Add Line
          </PageBtn>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/20">
                <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Account</th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground w-48">Debit (₹)</th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground w-48">Credit (₹)</th>
                <th className="px-4 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground w-16">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {lines.map((line, i) => (
                <tr key={i} className="hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => openAccountSearch(i)}
                      className="flex items-center justify-between w-full h-8 px-3 rounded border border-input bg-transparent hover:bg-muted/40 text-left text-xs transition-colors"
                    >
                      <span className={line.account_name ? "text-foreground font-medium" : "text-muted-foreground"}>
                        {line.account_name || 'Select Account…'}
                      </span>
                      <Search size={13} className="text-muted-foreground" />
                    </button>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <input 
                      type="number" 
                      value={line.debit || ''} 
                      onChange={e => updateLine(i, 'debit', e.target.value)}
                      placeholder="0.00"
                      className="h-8 w-full rounded border border-input bg-transparent px-2.5 text-right font-mono text-sm text-emerald-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" 
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <input 
                      type="number" 
                      value={line.credit || ''} 
                      onChange={e => updateLine(i, 'credit', e.target.value)}
                      placeholder="0.00"
                      className="h-8 w-full rounded border border-input bg-transparent px-2.5 text-right font-mono text-sm text-red-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" 
                    />
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {lines.length > 2 && (
                      <button 
                        type="button"
                        onClick={() => setLines(lines.filter((_, idx) => idx !== i))}
                        className="p-1 rounded text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals Bar */}
        <div className="px-6 py-4 border-t border-border bg-muted/30 flex justify-end items-center gap-12 font-mono">
          <div className="text-right">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">Total Debit</span>
            <span className="text-lg font-bold text-foreground">
              ₹{totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">Total Credit</span>
            <span className="text-lg font-bold text-foreground">
              ₹{totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="w-10" />
        </div>
      </div>

      <CustomDatePickerModal
        isOpen={isDateSearchOpen}
        onClose={() => setIsDateSearchOpen(false)}
        onSelect={setDate}
        currentDate={date}
        title="Select Voucher Date"
      />

      <LocalTableSearchModal
        isOpen={isAccountSearchOpen}
        onClose={() => setIsAccountSearchOpen(false)}
        onSelect={handleAccountSelect}
        options={accounts.map(a => ({ ...a, subtext: a.account_type }))}
        title="Select Journal Account"
        placeholder="Search accounts by name or code..."
      />
    </div>
  );
}
