"use client";
import { getAuthToken } from '@/api/client';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Search, FileText, BookOpen } from 'lucide-react';
import { useLedgerStore } from '@/store/ledgerStore';
import { LocalTableSearchModal } from '@/components/LocalTableSearchModal';
import { DataPageHeader } from '@/components/DataPageHeader';
import { PageBtn } from '@/components/PageBtn';
import { FormRatingBadge } from '@/components/FormRatingBadge';

const getHeaders = () => ({
  'Authorization': `Bearer ${(getAuthToken() || '')}`,
  'Content-Type': 'application/json',
});

export default function AdvancedLedgersPage() {
  const router = useRouter();
  const { ledgers, fetchLedgers } = useLedgerStore();
  
  const [loading, setLoading] = useState(true);
  const [activeLedgerId, setActiveLedgerId] = useState<string | null>(null);
  const [isLedgerSearchOpen, setIsLedgerSearchOpen] = useState(false);
  
  const [statement, setStatement] = useState<any[]>([]);
  const [loadingStmt, setLoadingStmt] = useState(false);

  useEffect(() => {
    fetchLedgers().finally(() => setLoading(false));
  }, [fetchLedgers]);

  useEffect(() => {
    if (activeLedgerId) {
      setLoadingStmt(true);
      fetch(`/api/accounting/reports/party-ledger/${activeLedgerId}`, { headers: getHeaders() })
        .then(res => res.ok ? res.json() : [])
        .then(data => { setStatement(data || []); setLoadingStmt(false); })
        .catch(() => setLoadingStmt(false));
    }
  }, [activeLedgerId]);

  const activeLedger = ledgers.find(l => l.id === activeLedgerId);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">
        Loading secure ledgers...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-6">
      {/* Header */}
      <DataPageHeader
        title="Ledger Statement"
        description="View transaction history and statement for any account."
        actions={
          <PageBtn
            variant="ghost"
            icon={<ArrowLeft size={14} />}
            onClick={() => router.back()}
          >
            Back
          </PageBtn>
        }
      />

      {/* Selector & Balance Card */}
      <div className="rounded-lg border border-border bg-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 max-w-md">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">
              Select Party / Ledger
            </label>
            <button
              type="button"
              onClick={() => setIsLedgerSearchOpen(true)}
              className="flex items-center justify-between w-full h-10 px-3.5 rounded-md border border-input bg-transparent hover:bg-muted/50 text-left text-sm transition-colors"
            >
              <span className={activeLedger ? "font-medium text-foreground" : "text-muted-foreground"}>
                {activeLedger ? activeLedger.name : "Search Customer / Party / Ledger..."}
              </span>
              <Search size={15} className="text-muted-foreground" />
            </button>
          </div>

          {activeLedger && (
            <div className="flex flex-col sm:items-end">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Current Balance
              </span>
              <div className="flex items-baseline gap-1.5 font-mono">
                <span className={`text-2xl font-bold ${activeLedger.balance >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                  ₹{Math.abs(activeLedger.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
                <span className="text-xs font-semibold uppercase text-muted-foreground">
                  {activeLedger.balance >= 0 ? 'Dr' : 'Cr'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Statement Table Section */}
      <div className="rounded-lg border border-border bg-card flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">Statement Details</h2>
          <FormRatingBadge context="ledger" className="hidden sm:inline-flex" />
          </div>
          {statement.length > 0 && (
            <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-muted text-muted-foreground">
              {statement.length} Entries
            </span>
          )}
        </div>

        <div className="overflow-x-auto min-h-[300px]">
          {!activeLedger ? (
            <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
              <BookOpen size={36} className="opacity-30 mb-2" />
              <p className="text-sm">Select an account ledger above to view its statement.</p>
            </div>
          ) : loadingStmt ? (
            <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
              Loading statement...
            </div>
          ) : statement.length === 0 ? (
            <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
              No transactions found for this ledger.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/20">
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Date</th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Voucher</th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Narration</th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Debit (Dr)</th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Credit (Cr)</th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {statement.map((entry, idx) => (
                  <tr key={idx} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2.5 text-foreground whitespace-nowrap">
                      {new Date(entry.date).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {entry.voucher_no}
                    </td>
                    <td className="px-4 py-2.5 text-foreground max-w-xs truncate">
                      {entry.narration || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-emerald-500 whitespace-nowrap">
                      {entry.debit > 0 ? `₹${entry.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : ''}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-red-500 whitespace-nowrap">
                      {entry.credit > 0 ? `₹${entry.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : ''}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-foreground whitespace-nowrap">
                      ₹{Math.abs(entry.balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })} {entry.balance >= 0 ? 'Dr' : 'Cr'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <LocalTableSearchModal
        isOpen={isLedgerSearchOpen}
        onClose={() => setIsLedgerSearchOpen(false)}
        onSelect={(opt: any) => setActiveLedgerId(opt.id)}
        options={ledgers.map(l => ({ ...l, subtext: l.account_type }))}
        title="Search Ledger / Party"
        placeholder="Type to search all accounts..."
      />
    </div>
  );
}
