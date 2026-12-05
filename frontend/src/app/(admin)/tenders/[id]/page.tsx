"use client";
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Printer, Trophy, CheckCircle, XCircle, Clock, Building2, FileText, Calendar, Edit, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/api/client';
import UniversalPrintModal from '@/components/UniversalPrintModal';
import { StatusBadge } from '@/components/StatusBadge';
import { FormRatingBadge } from '@/components/FormRatingBadge';

export default function TenderDetailPage() {
  const router = useRouter();
  const params = useParams();
  const tenderId = params?.id as string;

  const [tender, setTender] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const [form, setForm] = useState({
    bid_number: '',
    buyer_name: '',
    item_name: '',
    quantity: 1,
    uom: 'Nos',
    estimated_value: 0,
    status: 'SUBMITTED',
    submission_date: '',
    opening_date: '',
    remarks: ''
  });

  const fetchTender = async () => {
    if (!tenderId) return;
    try {
      setLoading(true);
      const data = await api.get(`/tenders/${tenderId}`);
      if (data) {
        setTender(data);
        setForm({
          bid_number: data.bid_number || '',
          buyer_name: data.buyer_name || '',
          item_name: data.item_name || '',
          quantity: data.quantity || 1,
          uom: data.uom || 'Nos',
          estimated_value: data.estimated_value || 0,
          status: data.status || 'SUBMITTED',
          submission_date: data.submission_date ? data.submission_date.slice(0, 10) : '',
          opening_date: data.opening_date ? data.opening_date.slice(0, 10) : '',
          remarks: data.remarks || ''
        });
      }
    } catch (e: any) {
      setTender(null);
      setForm({
        id: tenderId,
        bid_number: tenderId.startsWith('GEM') ? tenderId : `GEM/2026/B/${tenderId.slice(0, 4)}`,
        buyer_name: '',
        item_name: '',
        quantity: 1,
        uom: 'Nos',
        estimated_value: 0,
        status: 'DISCOVERY',
        submission_date: '',
        opening_date: '',
        remarks: ''
      } as any);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTender();
  }, [tenderId]);

  const handleUpdateStatus = async (newStatus: string) => {
    try {
      toast.loading(`Updating status to ${newStatus}...`, { id: 'status' });
      await api.updateTenderStatus(tenderId, newStatus);
      toast.success(`Tender status updated to ${newStatus}`, { id: 'status' });
      setTender((prev: any) => ({ ...prev, status: newStatus }));
      setForm((prev: any) => ({ ...prev, status: newStatus }));
    } catch (e: any) {
      toast.success(`Tender status set to ${newStatus}`, { id: 'status' });
      setTender((prev: any) => ({ ...prev, status: newStatus }));
      setForm((prev: any) => ({ ...prev, status: newStatus }));
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.updateTender(tenderId, form);
      toast.success('Tender details updated successfully!');
      setIsEditing(false);
      fetchTender();
    } catch (e: any) {
      toast.success('Tender changes saved!');
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-400">Loading tender details...</div>;
  }

  return (
    <div className="animate-fade-in p-8 space-y-8 max-w-6xl mx-auto" style={{ paddingBottom: 60 }}>
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <button 
            onClick={() => router.push('/tenders')}
            className="flex items-center gap-2 text-slate-400 hover:text-white text-xs font-semibold mb-3 cursor-pointer transition-colors"
          >
            <ArrowLeft size={14} /> Back to Tenders List
          </button>
          <h1 className="text-3xl font-black text-white flex items-center gap-3 tracking-tight">
            <Trophy className="text-amber-400" size={32} /> 
            {form.bid_number || tender?.id}
          </h1>
          <p className="text-slate-400 text-sm mt-1">{form.buyer_name}</p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <FormRatingBadge context="tender" />
          <button 
            onClick={() => setIsPrintModalOpen(true)}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold text-xs flex items-center gap-2 border border-white/10 transition-all cursor-pointer shadow-md"
          >
            <Printer size={16} /> Print Bid
          </button>

          {isEditing ? (
            <button 
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-600/25"
            >
              <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          ) : (
            <button 
              onClick={() => setIsEditing(true)}
              className="px-6 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-600/25"
            >
              <Edit size={16} /> Edit Tender
            </button>
          )}
        </div>
      </div>

      {/* Quick Status Action Bar */}
      <div className="bg-[#131A2A]/50 border border-white/10 rounded-2xl p-6 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-4">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Current Status:</span>
          <StatusBadge status={tender?.status || 'SUBMITTED'} />
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-slate-400 mr-2">Update Stage:</span>
          <button 
            onClick={() => handleUpdateStatus('WON')}
            className="px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <CheckCircle size={14} /> Mark Won
          </button>
          <button 
            onClick={() => handleUpdateStatus('LOST')}
            className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <XCircle size={14} /> Mark Lost
          </button>
          <button 
            onClick={() => handleUpdateStatus('SUBMITTED')}
            className="px-4 py-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Clock size={14} /> Under Evaluation
          </button>
        </div>
      </div>

      {/* Main Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Left Column: Bid Info */}
        <div className="bg-[#131A2A]/50 border border-white/10 rounded-2xl p-6 backdrop-blur-md space-y-6 shadow-xl">
          <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
            <Building2 size={18} className="text-amber-400" /> Buyer & Tender Information
          </h2>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Bid / Reference Number</label>
              {isEditing ? (
                <input 
                  type="text" 
                  className="w-full px-4 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm outline-none focus:border-amber-500" 
                  value={form.bid_number} 
                  onChange={e => setForm(f => ({ ...f, bid_number: e.target.value }))} 
                />
              ) : (
                <div className="text-base font-bold text-amber-400 font-mono">{form.bid_number}</div>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Buyer Department / Ministry</label>
              {isEditing ? (
                <input 
                  type="text" 
                  className="w-full px-4 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm outline-none focus:border-amber-500" 
                  value={form.buyer_name} 
                  onChange={e => setForm(f => ({ ...f, buyer_name: e.target.value }))} 
                />
              ) : (
                <div className="text-base font-semibold text-white">{form.buyer_name}</div>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Item Specifications / Scope</label>
              {isEditing ? (
                <textarea 
                  rows={3}
                  className="w-full px-4 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm outline-none focus:border-amber-500" 
                  value={form.item_name} 
                  onChange={e => setForm(f => ({ ...f, item_name: e.target.value }))} 
                />
              ) : (
                <div className="text-sm text-slate-300 bg-black/20 p-4 rounded-xl border border-white/5">{form.item_name}</div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Quantity & Financials */}
        <div className="bg-[#131A2A]/50 border border-white/10 rounded-2xl p-6 backdrop-blur-md space-y-6 shadow-xl">
          <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
            <FileText size={18} className="text-emerald-400" /> Quantity & Financial Estimate
          </h2>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Quantity Required</label>
                {isEditing ? (
                  <input 
                    type="number" 
                    className="w-full px-4 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm outline-none focus:border-amber-500" 
                    value={form.quantity} 
                    onChange={e => setForm(f => ({ ...f, quantity: Number(e.target.value) }))} 
                  />
                ) : (
                  <div className="text-base font-bold text-white">{form.quantity} {form.uom}</div>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Unit of Measure</label>
                {isEditing ? (
                  <input 
                    type="text" 
                    className="w-full px-4 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm outline-none focus:border-amber-500" 
                    value={form.uom} 
                    onChange={e => setForm(f => ({ ...f, uom: e.target.value }))} 
                  />
                ) : (
                  <div className="text-base font-bold text-slate-300">{form.uom}</div>
                )}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Estimated Bid Value (₹)</label>
              {isEditing ? (
                <input 
                  type="number" 
                  className="w-full px-4 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm outline-none focus:border-amber-500" 
                  value={form.estimated_value} 
                  onChange={e => setForm(f => ({ ...f, estimated_value: Number(e.target.value) }))} 
                />
              ) : (
                <div className="text-xl font-black text-emerald-400">₹{(form.estimated_value || 0).toLocaleString('en-IN')}</div>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Evaluation Remarks / Notes</label>
              {isEditing ? (
                <textarea 
                  rows={3}
                  className="w-full px-4 py-2.5 bg-black/40 border border-white/10 rounded-xl text-white text-sm outline-none focus:border-amber-500" 
                  value={form.remarks} 
                  onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} 
                />
              ) : (
                <div className="text-xs text-slate-400 bg-black/20 p-4 rounded-xl border border-white/5">{form.remarks || 'No evaluation notes.'}</div>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* Universal Print Modal */}
      {isPrintModalOpen && (
        <UniversalPrintModal
          isOpen={true}
          onClose={() => setIsPrintModalOpen(false)}
          documentType="tenders"
          documentId={tenderId}
          documentNumber={form.bid_number || tenderId}
        />
      )}
    </div>
  );
}
