"use client";
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Search, FileText } from 'lucide-react';
import { api } from '@/api/client';
import { LocalTableSearchModal } from '@/components/LocalTableSearchModal';
import { DataPageHeader } from '@/components/DataPageHeader';
import { PageBtn } from '@/components/PageBtn';
import { FormRatingBadge } from '@/components/FormRatingBadge';

const TALLY_GROUPS = [
  { id: '1', name: "Bank Accounts" },
  { id: '2', name: "Bank OD (Overdraft) Accounts" },
  { id: '3', name: "Branch / Divisions" },
  { id: '4', name: "Capital Account" },
  { id: '5', name: "Cash-in-Hand" },
  { id: '6', name: "Current Assets" },
  { id: '7', name: "Current Liabilities" },
  { id: '8', name: "Deposits (Asset)" },
  { id: '9', name: "Direct Expenses" },
  { id: '10', name: "Direct Incomes" },
  { id: '11', name: "Duties & Taxes" },
  { id: '12', name: "Fixed Assets" },
  { id: '13', name: "Indirect Expenses" },
  { id: '14', name: "Indirect Incomes" },
  { id: '15', name: "Investments" },
  { id: '16', name: "Loans & Advances (Asset)" },
  { id: '17', name: "Loans (Liability)" },
  { id: '18', name: "Misc. Expenses (Asset)" },
  { id: '19', name: "Provisions" },
  { id: '20', name: "Purchase Accounts" },
  { id: '21', name: "Reserves & Surplus" },
  { id: '22', name: "Sales Accounts" },
  { id: '23', name: "Secured Loans" },
  { id: '24', name: "Stock-in-Hand" },
  { id: '25', name: "Sundry Creditors" },
  { id: '26', name: "Sundry Debtors" },
  { id: '27', name: "Suspense Account" },
  { id: '28', name: "Unsecured Loans" }
];

export default function GroupLedgerPage() {
  const router = useRouter();
  
  const [allAccounts, setAllAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedGroupName, setSelectedGroupName] = useState<string>('Sundry Debtors');
  const [isGroupSearchOpen, setIsGroupSearchOpen] = useState(false);

  useEffect(() => {
    api.getCustomers().then(data => {
      setAllAccounts(Array.isArray(data) ? data : []);
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  }, []);

  const filteredAccounts = allAccounts.filter(a => a.group_name === selectedGroupName);
  const totalBalance = filteredAccounts.reduce((sum, a) => sum + Number(a.opening_balance || 0), 0);
  const isPositive = totalBalance >= 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">
        Loading group ledger...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-6">
      {/* Header */}
      <DataPageHeader
        title="Group Ledger"
        description="View consolidated balances for all accounts within a specific ledger group."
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
              Select Ledger Group
            </label>
            <button
              type="button"
              onClick={() => setIsGroupSearchOpen(true)}
              className="flex items-center justify-between w-full h-10 px-3.5 rounded-md border border-input bg-transparent hover:bg-muted/50 text-left text-sm transition-colors"
            >
              <span className="font-medium text-foreground">{selectedGroupName}</span>
              <Search size={15} className="text-muted-foreground" />
            </button>
          </div>

          <div className="flex flex-col sm:items-end">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Total Group Balance
            </span>
            <div className="flex items-baseline gap-1.5 font-mono">
              <span className={`text-2xl font-bold ${isPositive ? "text-emerald-500" : "text-red-500"}`}>
                ₹{Math.abs(totalBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                {isPositive ? 'Dr' : 'Cr'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Table Section */}
      <div className="rounded-lg border border-border bg-card flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">Accounts in {selectedGroupName}</h2>
          <FormRatingBadge context="ledger" className="hidden sm:inline-flex" />
          </div>
          <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-muted text-muted-foreground">
            {filteredAccounts.length} Accounts
          </span>
        </div>

        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/20">
                <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Account Name</th>
                <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Entity Type</th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Current Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {filteredAccounts.map(acc => {
                const bal = Number(acc.opening_balance || 0);
                const isBalPositive = bal >= 0;
                const name = acc.party_name || acc.customer_name || acc.vendor_name || 'Unknown Ledger';
                
                return (
                  <tr 
                    key={acc.id} 
                    onClick={() => router.push(`/accounts/${acc.id}`)}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-2.5 font-medium text-foreground whitespace-nowrap">{name}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded border border-border text-[11px] font-mono text-muted-foreground">
                        {acc.entity_type || 'LEDGER'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium whitespace-nowrap">
                      <span className={isBalPositive ? "text-emerald-500" : "text-red-500"}>
                        ₹{Math.abs(bal).toLocaleString('en-IN', { minimumFractionDigits: 2 })} {isBalPositive ? 'Dr' : 'Cr'}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {filteredAccounts.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-16 text-center text-sm text-muted-foreground">
                    No accounts found in this group.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <LocalTableSearchModal
        isOpen={isGroupSearchOpen}
        onClose={() => setIsGroupSearchOpen(false)}
        onSelect={(opt: any) => setSelectedGroupName(opt.name)}
        options={TALLY_GROUPS}
        title="Search Ledger Groups"
        placeholder="Search for Bank, Debtors, Expenses..."
      />
    </div>
  );
}
