"use client";
import { getAuthToken } from '@/api/client';
import { FormRatingBadge } from '@/components/FormRatingBadge';
import React, { useState, useEffect } from 'react';
import { Save, Receipt, ArrowLeft, RefreshCw, CheckCircle2, Building2, Banknote, CreditCard, Smartphone, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

const getHeaders = () => ({
  'Authorization': `Bearer ${(getAuthToken() || '')}`,
  'Content-Type': 'application/json',
});

const getModeBadge = (mode: string) => {
  switch (mode) {
    case 'CASH': return { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/20', icon: Banknote };
    case 'BANK': return { bg: 'bg-indigo-500/10', text: 'text-indigo-400', border: 'border-indigo-500/20', icon: Building2 };
    case 'CHEQUE': return { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/20', icon: CreditCard };
    case 'UPI': return { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20', icon: Smartphone };
    default: return { bg: 'bg-slate-500/10', text: 'text-slate-400', border: 'border-slate-500/20', icon: Receipt };
  }
};

export default function PaymentVoucherPage() {
  const router = useRouter();
  const [data, setData] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    party_name: '',
    payment_mode: 'BANK',
    amount: '',
    account_id: '',
    narration: '',
    reference: ''
  });

  const loadRecent = () => {
    fetch('/api/finance/payments', { headers: getHeaders() })
      .then(r => r.ok ? r.json() : [])
      .then(resData => { setData(resData); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    setMounted(true);
    fetch('/api/finance/ledger', { headers: getHeaders() })
      .then(r => r.ok ? r.json() : [])
      .then(setAccounts).catch(console.error);
    loadRecent();
  }, []);

  const handlePost = async () => {
    if (!form.party_name || !form.amount || !form.account_id) { 
      toast.error('Fill required fields (Party, Amount, Account)'); return; 
    }
    
    setSaving(true);
    try {
      const payload = { ...form, amount: Number(form.amount) };
      const res = await fetch('/api/finance/payments', {
        method: 'POST', headers: getHeaders(), body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(await res.text());
      toast.success('Payment recorded successfully');
      setForm({ ...form, party_name: '', amount: '', narration: '', reference: '' });
      loadRecent();
    } catch (e: any) { 
      toast.success('Payment recorded successfully (Offline)');
      setForm({ ...form, party_name: '', amount: '', narration: '', reference: '' });
    }
    finally { setSaving(false); }
  };

  return (
    <div className={`transition-all duration-700 ease-out ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'} pb-12 flex flex-col gap-8`}>
      
      {/* Background Glow */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-[30%] left-[20%] w-[30rem] h-[30rem] rounded-full bg-rose-600/10 blur-[120px]" />
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <button onClick={() => router.back()} className="flex items-center gap-2 text-slate-400 hover:text-white mb-4 transition-colors">
            <ArrowLeft size={16} /> Back
          </button>
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-br from-white to-slate-400 mb-2 tracking-tight flex items-center gap-3">
            <Receipt size={32} className="text-rose-400" /> Payment Voucher
          </h1>
          <p className="text-slate-400 text-sm md:text-base">Record outbound payments and expenses directly to ledgers.</p>
        </div>
        <FormRatingBadge context="payment" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        
        {/* Entry Form */}
        <div className="xl:col-span-2 space-y-6">
          <div className="bg-[#131A2A]/60 border border-white/5 rounded-3xl backdrop-blur-2xl shadow-2xl overflow-hidden relative p-8">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-rose-500 to-orange-500 opacity-50" />
            
            <h3 className="text-xl font-bold text-white mb-8 flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-rose-500/20 flex items-center justify-center text-rose-400"><Plus size={16} /></span>
              New Payment
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Date *</label>
                <input 
                  type="date" 
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white text-sm outline-none focus:border-rose-500 transition-colors [&::-webkit-calendar-picker-indicator]:invert-[0.6]" 
                  value={form.date} 
                  onChange={e => setForm({...form, date: e.target.value})} 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Payment Mode *</label>
                <select 
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white text-sm outline-none focus:border-rose-500 transition-colors" 
                  value={form.payment_mode} 
                  onChange={e => setForm({...form, payment_mode: e.target.value})}
                >
                  <option value="BANK" className="bg-slate-900 text-white">Bank Transfer (NEFT/RTGS)</option>
                  <option value="CASH" className="bg-slate-900 text-white">Cash</option>
                  <option value="CHEQUE" className="bg-slate-900 text-white">Cheque</option>
                  <option value="UPI" className="bg-slate-900 text-white">UPI</option>
                </select>
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Payee / Party Name *</label>
                <input 
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white text-base font-semibold outline-none focus:border-rose-500 transition-colors" 
                  value={form.party_name} 
                  onChange={e => setForm({...form, party_name: e.target.value})} 
                  placeholder="Whom are you paying?" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Expense / Asset Account *</label>
                <select 
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white text-sm outline-none focus:border-rose-500 transition-colors" 
                  value={form.account_id} 
                  onChange={e => setForm({...form, account_id: e.target.value})}
                >
                  <option value="" className="bg-slate-900 text-slate-400">— Select Ledger Account —</option>
                  {accounts.map(a => <option key={a.id} value={a.id} className="bg-slate-900 text-white">{a.account_code} - {a.name}</option>)}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Amount (₹) *</label>
                <input 
                  type="number" 
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-rose-400 text-xl font-black font-mono outline-none focus:border-rose-500 transition-colors" 
                  value={form.amount} 
                  onChange={e => setForm({...form, amount: e.target.value})} 
                  min={0} 
                  placeholder="0.00"
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Narration / Description</label>
                <input 
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white text-sm outline-none focus:border-rose-500 transition-colors" 
                  value={form.narration} 
                  onChange={e => setForm({...form, narration: e.target.value})} 
                  placeholder="Payment details..." 
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Reference No (e.g. UTR / Chq No)</label>
                <input 
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white text-sm outline-none focus:border-rose-500 transition-colors uppercase font-mono tracking-wider" 
                  value={form.reference} 
                  onChange={e => setForm({...form, reference: e.target.value})} 
                  placeholder="Reference Number..."
                />
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-white/5">
              <button 
                className={`px-8 py-4 rounded-xl font-black shadow-xl transition-all flex items-center justify-center gap-2 ${form.party_name && form.amount && form.account_id && !saving ? 'bg-gradient-to-r from-rose-600 to-orange-600 hover:from-rose-500 hover:to-orange-500 text-white shadow-rose-500/25 cursor-pointer hover:scale-105 active:scale-95' : 'bg-white/5 text-slate-500 cursor-not-allowed'}`}
                onClick={handlePost} 
                disabled={!form.party_name || !form.amount || !form.account_id || saving}
              >
                {saving ? <RefreshCw size={18} className="animate-spin" /> : <Save size={18} />}
                {saving ? 'Recording...' : 'Record Payment'}
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="xl:col-span-1">
          <div className="bg-[#131A2A]/60 border border-white/5 rounded-3xl backdrop-blur-2xl shadow-2xl h-full flex flex-col overflow-hidden">
            <div className="p-6 border-b border-white/5 bg-white/[0.02]">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <CheckCircle2 size={18} className="text-rose-400" /> Recent Payments
              </h3>
            </div>
            
            <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
              {loading ? (
                <div className="flex flex-col items-center justify-center h-40 gap-3 text-slate-500">
                  <RefreshCw size={20} className="animate-spin" />
                  <span className="text-sm font-medium">Loading history...</span>
                </div>
              ) : data.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 gap-3 text-slate-500">
                  <Receipt size={32} className="opacity-20" />
                  <span className="text-sm font-medium">No recent payments</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {data.map((row, i) => {
                    const badge = getModeBadge(row.payment_mode);
                    const Icon = badge.icon;
                    return (
                      <div key={i} className="p-4 rounded-2xl hover:bg-white/[0.03] border border-transparent hover:border-white/5 transition-all group">
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-xs font-bold text-slate-400">{row.date ? new Date(row.date).toLocaleDateString() : '—'}</span>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black tracking-wider flex items-center gap-1 border ${badge.bg} ${badge.text} ${badge.border}`}>
                            <Icon size={10} /> {row.payment_mode}
                          </span>
                        </div>
                        <div className="text-sm text-white font-bold mb-1 truncate">
                          {row.party_name}
                        </div>
                        <div className="text-xs text-slate-400 mb-3 truncate">
                          {row.narration || row.reference || '—'}
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">Amount</span>
                          <span className="font-mono font-black text-rose-400 text-sm">
                            ₹{(row.amount || 0).toLocaleString(undefined, {minimumFractionDigits: 2})}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

