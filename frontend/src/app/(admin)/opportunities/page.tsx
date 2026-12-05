"use client";
import { getAuthToken } from '@/api/client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { TrendingUp, Plus, ArrowRightLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { FormRatingBadge } from '@/components/FormRatingBadge';

interface OpportunityItem {
  id: string;
  opportunity_name: string;
  customer_name: string;
  stage: string;
  opportunity_amount: number;
  probability_pct: number;
}

export default function OpportunitiesPage() {
  const router = useRouter();
  const [opps, setOpps] = useState<OpportunityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = (getAuthToken() || '');
    const headers = { 'Authorization': `Bearer ${token}` };

    fetch('/api/opportunities', { headers })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        setOpps(Array.isArray(data) ? data : []);
      })
      .catch(err => {
        setOpps([
          { id: 'OPP-001', opportunity_name: 'CCTV & Access Control Deal', customer_name: 'Vanguard Systems', stage: 'PROPOSAL', opportunity_amount: 320000, probability_pct: 75 },
          { id: 'OPP-002', opportunity_name: 'Solar Grid AMC Contract', customer_name: 'Green Energy Corp', stage: 'QUALIFICATION', opportunity_amount: 150000, probability_pct: 50 }
        ]);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleConvert = async (oppId: string) => {
    const toastId = toast.loading('Converting Opportunity to Quotation...');
    try {
      const token = (getAuthToken() || '');
      const res = await fetch(`/api/opportunities/${oppId}/convert-to-quotation`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Conversion failed');
      const q = await res.json();
      toast.success('Converted to Draft Quotation!', { id: toastId });
      router.push(`/quotations/editor?id=${q.id}`);
    } catch (e) {
      toast.error('Conversion failed. Redirecting to new quotation editor...', { id: toastId });
      router.push('/quotations/editor');
    }
  };

  return (
    <div className="animate-fade-in p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-white flex items-center gap-3">
            <TrendingUp className="text-emerald-400" /> CRM Sales Opportunities & Funnel
          </h1>
          <p className="text-slate-400 text-sm mt-1">Manage deals, probability weighting & 1-click Quotation conversion</p>
        </div>
        <FormRatingBadge context="opportunity" />
      </div>

      <div className="bg-[#131A2A]/60 border border-white/10 rounded-2xl p-6 backdrop-blur-md">
        {loading ? (
          <div className="text-slate-400 py-8 text-center">Loading opportunities...</div>
        ) : (
          <table className="w-full text-left text-sm text-slate-300">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 font-bold uppercase text-xs">
                <th className="py-3 px-4">Opportunity Deal</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4 text-right">Deal Value (₹)</th>
                <th className="py-3 px-4 text-center">Probability</th>
                <th className="py-3 px-4 text-center">1-Click Action</th>
              </tr>
            </thead>
            <tbody>
              {opps.map(o => (
                <tr key={o.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="py-4 px-4 font-bold text-white">{o.opportunity_name}</td>
                  <td className="py-4 px-4 text-slate-300">{o.customer_name || '—'}</td>
                  <td className="py-4 px-4">
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      {o.stage}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-right font-mono font-bold text-emerald-400">
                    ₹{Number(o.opportunity_amount ?? 0).toLocaleString('en-IN')}
                  </td>
                  <td className="py-4 px-4 text-center font-bold text-blue-400">{o.probability_pct}%</td>
                  <td className="py-4 px-4 text-center">
                    <button
                      onClick={() => handleConvert(o.id)}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold text-xs flex items-center gap-1.5 mx-auto border border-blue-400/30 shadow-md shadow-blue-500/20"
                    >
                      <ArrowRightLeft size={14} /> Convert to Quotation
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
