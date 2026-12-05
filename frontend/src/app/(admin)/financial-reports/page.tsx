"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';
import { useState } from 'react';
import { Printer, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/api/client';
import { DataPageHeader } from '@/components/DataPageHeader';
import { PageBtn } from '@/components/PageBtn';
import { MasterRatingPanel } from '@/components/MasterRatingPanel';
import { StarRating } from '@/components/StarRating';

export default function FinancialReportsPage() {
  const [tab, setTab] = useState<'PL' | 'BS'>('PL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [loading, setLoading] = useState(false);
  const [plData, setPlData] = useState<any>(null);
  const [bsData, setBsData] = useState<any>(null);

  const format = (v: number) => `₹${(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  const generateReport = async () => {
    setLoading(true);
    try {
      const q = `?start_date=${startDate}&end_date=${endDate}`;
      if (tab === 'PL') {
        const data = await api.get(`/accounting/profit-and-loss${q}`);
        if (data) setPlData(data);
        else toast.error('Failed to generate P&L');
      } else {
        const data = await api.get(`/accounting/balance-sheet${q}`);
        if (data) setBsData(data);
        else toast.error('Failed to generate Balance Sheet');
      }
    } catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  };

  const handlePrint = () => { window.print(); };

  return (
    <div className="flex flex-col gap-6 pb-12 w-full">
      {/* Header */}
      <DataPageHeader
        title="Financial Reports"
        description="Official Profit & Loss and Balance Sheet Statements"
        actions={
          <div className="flex items-center gap-2">
            <FormRatingBadge context="financial-reports" />
            <PageBtn
            variant="secondary"
            icon={<Printer size={14} />}
            onClick={handlePrint}
          >
            Print
          </PageBtn>
          </div>
        }
      />

      {/* Control Card */}
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Tab Switcher */}
          <div className="inline-flex rounded-md border border-border p-1 bg-muted/40">
            <button
              type="button"
              onClick={() => setTab('PL')}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                tab === 'PL' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Profit & Loss
            </button>
            <button
              type="button"
              onClick={() => setTab('BS')}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                tab === 'BS' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Balance Sheet
            </button>
          </div>
          
          {/* Date Filter & Action */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">From:</span>
              <input 
                type="date" 
                className="h-8 rounded-md border border-input bg-transparent px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={startDate} 
                onChange={e => setStartDate(e.target.value)} 
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">To:</span>
              <input 
                type="date" 
                className="h-8 rounded-md border border-input bg-transparent px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={endDate} 
                onChange={e => setEndDate(e.target.value)} 
              />
            </div>
            <PageBtn
              variant="primary"
              size="sm"
              onClick={generateReport}
              disabled={loading}
            >
              {loading ? 'Generating…' : 'Generate'}
            </PageBtn>
          </div>
        </div>
      </div>

      {/* Report Body */}
      {loading ? (
        <div className="rounded-lg border border-border bg-card p-16 text-center text-sm text-muted-foreground">
          Analyzing ledger data…
        </div>
      ) : tab === 'PL' && plData ? (
        <div className="rounded-lg border border-border bg-card p-8" id="printable-report">
          <div className="text-center mb-8 border-b border-border pb-4">
            <h2 className="text-xl font-bold text-foreground">Profit & Loss Statement</h2>
            <p className="text-xs text-muted-foreground mt-1">
              {startDate ? `Period: ${startDate} to ${endDate}` : `As of ${endDate}`}
            </p>
          </div>

          <div className="space-y-6">
            {/* Revenue */}
            <div>
              <div className="flex justify-between items-center border-b border-border pb-2 text-emerald-500 font-semibold text-sm">
                <span>Revenue (Income)</span>
                <span className="font-mono">{format(plData.total_revenue)}</span>
              </div>
              <div className="divide-y divide-border/30">
                {plData.revenue_items?.map((item: any, i: number) => (
                  <div key={i} className="flex justify-between py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
                    <span>{item.name}</span>
                    <span className="font-mono">{format(item.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Expenses */}
            <div>
              <div className="flex justify-between items-center border-b border-border pb-2 text-red-500 font-semibold text-sm">
                <span>Expenses</span>
                <span className="font-mono">{format(plData.total_expenses)}</span>
              </div>
              <div className="divide-y divide-border/30">
                {plData.expense_items?.map((item: any, i: number) => (
                  <div key={i} className="flex justify-between py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
                    <span>{item.name}</span>
                    <span className="font-mono">{format(item.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Net Profit */}
            <div className="flex flex-wrap justify-between items-center gap-3 p-4 rounded-md border border-border bg-muted/30">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-base text-foreground">Net Profit / (Loss)</span>
                <StarRating
                  value={plData.total_revenue > 0 ? Math.max(1, Math.min(5, Math.round(((plData.net_profit / plData.total_revenue) * 5 + 2.5) * 2) / 2)) : 0}
                  size={14}
                />
              </div>
              <span className={`font-mono text-lg font-bold ${plData.net_profit >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                {format(plData.net_profit)}
              </span>
            </div>
          </div>
        </div>
      ) : tab === 'BS' && bsData ? (
        <div className="rounded-lg border border-border bg-card p-8" id="printable-report">
          <div className="text-center mb-8 border-b border-border pb-4">
            <h2 className="text-xl font-bold text-foreground">Balance Sheet</h2>
            <p className="text-xs text-muted-foreground mt-1">As of {endDate}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Assets */}
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-border pb-2 text-sky-500 font-semibold text-sm">
                <span>Assets</span>
              </div>
              <div className="divide-y divide-border/30">
                {bsData.assets?.map((item: any, i: number) => (
                  <div key={i} className="flex justify-between py-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                    <span>{item.name}</span>
                    <span className="font-mono">{format(item.amount)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between border-t border-border pt-3 font-semibold text-sm text-foreground">
                <span>Total Assets</span>
                <span className="font-mono">{format(bsData.total_assets)}</span>
              </div>
            </div>

            {/* Liabilities & Equity */}
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-border pb-2 text-amber-500 font-semibold text-sm">
                <span>Liabilities & Equity</span>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-2">
                  Liabilities
                </span>
                <div className="divide-y divide-border/30">
                  {bsData.liabilities?.map((item: any, i: number) => (
                    <div key={i} className="flex justify-between py-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                      <span>{item.name}</span>
                      <span className="font-mono">{format(item.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-2">
                  Equity
                </span>
                <div className="divide-y divide-border/30">
                  {bsData.equity?.map((item: any, i: number) => (
                    <div key={i} className="flex justify-between py-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                      <span>{item.name}</span>
                      <span className="font-mono">{format(item.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-between border-t border-border pt-3 font-semibold text-sm text-foreground">
                <span>Total Liabilities & Equity</span>
                <span className="font-mono">{format(bsData.total_liabilities_equity)}</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border py-20 flex flex-col items-center justify-center text-center text-muted-foreground">
          <TrendingUp size={40} className="opacity-30 mb-3" />
          <p className="text-sm font-medium text-foreground">Select date range and click Generate</p>
          <p className="text-xs text-muted-foreground mt-1">Financial statements will calculate in real-time from active vouchers</p>
        </div>
      )}

      <MasterRatingPanel
        compact
        title="Financial Statements Rating"
        stats={plData ? { total_revenue: plData.total_revenue, net_profit: plData.net_profit } : undefined}
      />
    </div>
  );
}
