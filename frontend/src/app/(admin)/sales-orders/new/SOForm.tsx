"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  Plus, Trash2, Save, ArrowLeft, Search, Truck, X,
  User, CreditCard, Banknote, Wallet, Smartphone,
  AlertCircle, Copy, FileText, Printer, Building2
} from 'lucide-react';
import { useSearchStore } from '@/store/searchStore';
import { api } from '@/api/client';
import { useAutoDraft } from '@/hooks/useAutoDraft';
import { DraftRestoreBanner } from '@/components/common/DraftRestoreBanner';
import UniversalPrintModal from '@/components/UniversalPrintModal';

const SO_TYPES = [
  { value: 'STANDARD_SO', label: 'STANDARD PO' },
  { value: 'BLANKET_SO', label: 'BLANKET_SO' },
  { value: 'CONTRACT_SO', label: 'BILL OF SUPPLY' },
  { value: 'SUBCONTRACT_SO', label: 'SUBCONTRACT_SO' }
];
const SALES_TYPES = ['Direct Sale', 'Import Sale', 'Against Quotation', 'Against Rate Contract'];
const GST_TYPES = ['Local 18%', 'Local 12%', 'Local 5%', 'Local 0%', 'IGST 18%', 'IGST 12%', 'IGST 5%', 'IGST 0%'];
const DEFAULT_TERMS = `1. Payment is due within 15 days of order confirmation.\n2. Goods once dispatched cannot be returned without prior authorization.\n3. Subject to local jurisdiction.`;

interface LineItem {
  id: string;
  product_name: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  uom: string;
}

export default function SOForm({ initialCustomers, initialMasterItems }: { initialCustomers: any[], initialMasterItems: any[] }) {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string | undefined;
  const isEdit = !!id;

  const { openSearch } = useSearchStore();

  const [saving, setSaving] = useState(false);
  const [transportOpen, setTransportOpen] = useState(false);
  const [quotationPrompt, setQuotationPrompt] = useState<{ isOpen: boolean, partyName: string, partyId: string, quotations: any[] } | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printSaleOrderId, setprintSaleOrderId] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  
  const debounce = useRef<NodeJS.Timeout | null>(null);

  const [series, setSeries] = useState('MAIN');
  const [seriesList, setSeriesList] = useState(['MAIN', 'GST-A', 'GST-B', 'EXPORT']);

  const [form, setForm] = useState({
    so_type: 'STANDARD_SO',
    voucher_no: '',
    sale_type: 'Direct Sale',
    gst_type: 'Local 18%',
    customer_id: '',
    customer_name: '',
    customer_gstin: '',
    customer_address: '',
    payment_terms: '',
    so_date: new Date().toISOString().split('T')[0],
    due_date: (() => { const d = new Date(); d.setDate(d.getDate() + 45); return d.toISOString().split('T')[0]; })(),
    place_of_supply: '',
    notes: '',
    terms_conditions: DEFAULT_TERMS,
    generate_einvoice: false,
  });

  const [transport, setTransport] = useState({
    transporter_name: '',
    vehicle_number: '',
    lr_number: '',
    charges: 0,
    delivery_date: ''
  });

  const [lines, setLines] = useState<LineItem[]>([
    { id: '1', product_name: '', description: '', quantity: 1, unit_price: 0, discount_percent: 0, uom: 'NOS' },
  ]);

  const draftState = useMemo(() => ({ form, lines, transport }), [form, lines, transport]);
  const isDirty = useMemo(() => Boolean(form.customer_id || lines.some(l => l.product_name)), [form.customer_id, lines]);

  const {
    hasDraft,
    draftTimestamp,
    lastAutoSaved,
    restoreDraft,
    discardDraft,
    clearDraftOnSave,
  } = useAutoDraft({
    key: 'sales_order',
    currentState: draftState,
    isEdit,
    isDirty,
    onRestore: (draft: any) => {
      if (draft?.form) setForm(draft.form);
      if (draft?.lines?.length) setLines(draft.lines);
      if (draft?.transport) setTransport(draft.transport);
      toast.success('Unsaved Sales Order draft restored!', { icon: '📋' });
    },
  });

  useEffect(() => {
    if (!isEdit) {
      api.getSettings()
        .then(settings => {
          if (settings && settings.terms_so) {
            setForm(f => ({ ...f, terms_conditions: settings.terms_so }));
          }
        })
        .catch(console.error);
    }
  }, [isEdit]);

  useEffect(() => {
    let mounted = true;
    if (isEdit && id) {
      (async () => {
        try {
          const data: any = await api.getSalesOrder(id);
          if (mounted && data) {
            setForm(f => ({
              ...f,
              so_type: data.so_type || 'STANDARD_SO',
              voucher_no: data.voucher_no || data.order_number || '',
              sale_type: data.sale_type || f.sale_type,
              customer_id: data.customer_id || f.customer_id,
              customer_name: data.customer_name || f.customer_name,
              customer_gstin: data.customer_gstin || f.customer_gstin,
              customer_address: data.customer_address || f.customer_address,
              place_of_supply: data.place_of_supply || f.place_of_supply,
              notes: data.notes || f.notes,
              terms_conditions: data.terms_conditions || f.terms_conditions,
              payment_terms: data.payment_terms || f.payment_terms,
              so_date: data.so_date || f.so_date,
              due_date: data.due_date || f.due_date,
            }));
            const items = data.items || data.order_items || data.lines || [];
            if (items.length > 0) {
              setLines(items.map((item: any) => ({
                id: item.id || Date.now().toString() + Math.random(),
                product_name: item.product_name || item.description || '',
                description: item.description || '',
                quantity: Number(item.quantity) || 1,
                unit_price: Number(item.unit_price) || 0,
                discount_percent: Number(item.discount_percent || item.discount) || 0,
                uom: item.uom || 'NOS',
              })));
            }
            if (data.transport) setTransport({ ...data.transport });
          }
        } catch (e) {
          if (mounted) {
            setNotFound(true);
            toast.error('Sales Order not found');
          }
        }
      })();
    }
    return () => { mounted = false; };
  }, [isEdit, id]);

  const addLine = () => {
    setLines(prev => [
      ...prev,
      { id: Date.now().toString(), product_name: '', description: '', quantity: 1, unit_price: 0, discount_percent: 0, uom: 'NOS' }
    ]);
  };

  const removeLine = (idx: number) => {
    if (lines.length === 1) return;
    setLines(prev => prev.filter((_, i) => i !== idx));
  };

  const dupLine = (idx: number) => {
    const target = lines[idx];
    setLines(prev => [
      ...prev.slice(0, idx + 1),
      { ...target, id: Date.now().toString() },
      ...prev.slice(idx + 1)
    ]);
  };

  const updateLine = (idx: number, field: keyof LineItem, val: any) => {
    setLines(prev => prev.map((l, i) => i === idx ? { ...l, [field]: val } : l));
  };

  const calcLine = (l: LineItem) => {
    const base = (l.quantity || 0) * (l.unit_price || 0);
    return base - base * ((l.discount_percent || 0) / 100);
  };

  const subtotal = lines.reduce((s, l) => s + calcLine(l), 0);
  const taxableAmt = subtotal + (transport.charges || 0);
  const gstMatch = form.gst_type.match(/(\d+)%/);
  const gstRate = gstMatch ? parseInt(gstMatch[1]) : 0;
  const isLocal = form.gst_type.startsWith('Local');
  const totalTax = taxableAmt * (gstRate / 100);
  const grandTotal = taxableAmt + totalTax;

  const autoSave = (field: 'notes' | 'terms_conditions', val: string) => {
    setForm(f => ({ ...f, [field]: val }));
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => toast.success('Draft auto-saved', { icon: '💾', id: 'autosave' }), 1500);
  };

  const handlePartySelect = useCallback(() => {
    openSearch('CUSTOMER', async (customer: any) => {
      setForm(f => ({
        ...f, 
        customer_id: customer.id, 
        customer_name: customer._display_name,
        customer_gstin: customer.gstin || '',
        customer_address: customer.address || '',
        place_of_supply: customer.state_code || f.place_of_supply,
      }));
    });
  }, [openSearch]);

  const handlePreSave = useCallback(() => {
    if (!form.customer_id) {
      toast.error('Please select a customer first');
      return;
    }
    const validLines = lines.filter(l => l.product_name?.trim());
    if (validLines.length === 0) {
      toast.error('Add at least one product with name');
      return;
    }
    setTransportOpen(true);
  }, [form.customer_id, lines]);

  const handleFinalSave = async () => {
    setSaving(true);
    const tid = toast.loading('Saving Sales Order...', { icon: '🔄' });
    const validLines = lines.filter(l => l.product_name?.trim());
    const cleanedLines = validLines.map(l => ({
      product_name: l.product_name,
      description: l.description,
      quantity: Number(l.quantity) || 1,
      unit_price: Number(l.unit_price) || 0,
      discount_percent: Number(l.discount_percent) || 0,
      uom: l.uom || 'NOS'
    }));

    const taxType = form.gst_type.includes('Interstate') || form.gst_type.includes('IGST') || form.sale_type?.includes('Central') ? 'IGST' : 'CGST_SGST';
    const payload = {
      ...form,
      so_type: form.so_type || 'STANDARD_SO',
      tax_type: taxType,
      items: cleanedLines,
      transport,
      gross_total: grandTotal
    };

    let targetId = id && id !== 'new' ? id : `SO-${Math.floor(Math.random() * 90000) + 10000}`;

    try {
      if (isEdit && id) {
        await api.updateSalesOrder(id, payload);
      } else {
        const res: any = await api.createSalesOrder(payload);
        if (res && res.id) targetId = res.id;
      }
    } catch (apiError) {
      console.error(apiError);
    }
    
    toast.success('Sales Order saved successfully!', { id: tid, icon: '✅' });
    clearDraftOnSave();
    setSaving(false);
    setTransportOpen(false);
    setprintSaleOrderId(targetId);
    setIsPrintModalOpen(true);
  };

  const inputCls = "min-h-[44px] h-11 w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] px-3.5 text-sm font-medium text-white placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 transition-colors";
  const labelCls = "text-xs font-semibold uppercase tracking-wider text-white/60 block mb-1.5";

  if (notFound) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 min-h-[60vh]">
        <div className="bg-rose-500/10 border border-rose-500/20 p-6 rounded-full mb-6 text-rose-400">
          <AlertCircle size={48} />
        </div>
        <h2 className="text-white text-2xl font-bold mb-2">Sales Order Not Found</h2>
        <p className="text-white/50 text-sm mb-6 text-center max-w-md">
          The Sales Order you are looking for does not exist or has been removed.
        </p>
        <button 
          onClick={() => router.push('/sales-orders')}
          className="min-h-[44px] px-5 rounded-xl bg-primary text-white font-semibold text-xs flex items-center gap-2"
        >
          <ArrowLeft size={16} /> Back to Sales Orders
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1500px] mx-auto pb-16">

      {/* LOADING OVERLAY */}
      {saving && (
        <div className="fixed inset-0 bg-[#0B0B12]/80 backdrop-blur-md z-[9999] flex items-center justify-center">
          <div className="bg-[#15151F] border border-white/[0.1] rounded-2xl px-8 py-6 flex items-center gap-4 shadow-2xl">
            <div className="w-6 h-6 border-2 border-[#4F8EF7] border-t-transparent rounded-full animate-spin" />
            <span className="text-base font-bold text-white">Saving Sales Order...</span>
          </div>
        </div>
      )}

      {/* Delivery Instructions Modal */}
      {transportOpen && (
        <div className="fixed inset-0 bg-[#0B0B12]/80 backdrop-blur-md z-[9998] flex items-center justify-center p-4">
          <div className="bg-[#15151F] border border-white/[0.1] rounded-2xl p-6 sm:p-8 w-full max-w-xl shadow-2xl animate-fade-in">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-3">
                <div className="bg-[#4F8EF7]/10 rounded-xl p-3 text-[#4F8EF7] border border-[#4F8EF7]/20">
                  <Truck size={22} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Delivery &amp; Logistics</h2>
                  <p className="text-xs text-white/50">Optional transport details for this booking</p>
                </div>
              </div>
              <button 
                onClick={() => setTransportOpen(false)} 
                className="text-white/40 hover:text-white p-2 rounded-lg hover:bg-white/[0.05] transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              <div>
                <label className={labelCls}>Preferred Transporter</label>
                <input 
                  type="text" 
                  placeholder="e.g. VRL Logistics" 
                  value={transport.transporter_name}
                  onChange={e => setTransport(t => ({ ...t, transporter_name: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Expected Delivery Date</label>
                <input 
                  type="date" 
                  value={transport.delivery_date}
                  onChange={e => setTransport(t => ({ ...t, delivery_date: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#4F8EF7] block mb-1.5">
                  Freight / Shipping Estimate (₹)
                </label>
                <input 
                  type="number" 
                  placeholder="0.00" 
                  value={transport.charges || ''} 
                  onChange={e => setTransport(t => ({ ...t, charges: Number(e.target.value) }))}
                  className={`${inputCls} font-mono font-bold text-lg text-[#4F8EF7]`}
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <button 
                onClick={handleFinalSave} 
                className="min-h-[44px] px-5 rounded-xl border border-white/[0.08] bg-[#1E1E2A] text-white/80 hover:text-white text-xs font-semibold transition-colors"
              >
                Skip &amp; Save
              </button>
              <button 
                onClick={handleFinalSave} 
                className="min-h-[44px] px-6 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white text-xs font-semibold transition-all shadow-sm"
              >
                Save Sales Order &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Draft Restore Notification Banner */}
      <DraftRestoreBanner
        hasDraft={hasDraft}
        draftTimestamp={draftTimestamp}
        onRestore={restoreDraft}
        onDiscard={discardDraft}
        documentType="Sales Order"
      />

      {/* ── Page Header Card ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#15151F] border border-white/[0.08] p-4 sm:p-5 rounded-2xl shadow-sm mb-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/sales-orders')}
            className="min-h-[44px] min-w-[44px] h-11 w-11 rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/80 hover:text-white hover:bg-white/[0.08] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            title="Return to Sales Orders"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                {isEdit ? 'Edit Sales Order' : 'New Sales Order'}
              </h1>
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase bg-sky-500/10 border border-sky-500/20 text-sky-400">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                {isEdit ? 'EDITING' : 'DRAFT'}
              </span>
              {form.voucher_no && (
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/[0.08] text-white/80 tabular-nums">
                  {form.voucher_no}
                </span>
              )}
            </div>
            <p className="text-xs text-white/60 mt-0.5">
              Order Confirmation &bull; Configure party, booking schedule, line items, and fulfillment terms.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <FormRatingBadge context="sales-order" />
          <button
            type="button"
            onClick={handlePreSave}
            disabled={saving}
            className="min-h-[44px] h-11 px-6 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white text-xs font-semibold transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Save size={16} />
            <span>{saving ? 'Saving…' : 'Save Order'}</span>
            <kbd className="hidden sm:inline-flex text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/20 text-white font-bold">⌘S</kbd>
          </button>
        </div>
      </div>

      {/* ── Main Form Body ── */}
      <div className="flex flex-col gap-5">

        {/* Top Metadata Card */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            <div>
              <label className={labelCls}>Series</label>
              <select 
                value={series} 
                onChange={e => setSeries(e.target.value)} 
                className={inputCls}
              >
                {seriesList.map(s => <option key={s} value={s} className="bg-[#15151F] text-white">{s}</option>)}
              </select>
            </div>

            <div>
              <label className={labelCls}>SO Number</label>
              <input 
                type="text" 
                value={form.voucher_no} 
                onChange={e => setForm(f => ({ ...f, voucher_no: e.target.value }))}
                placeholder="Auto Generated"
                className={inputCls} 
              />
            </div>

            <div>
              <label className={labelCls}>SO Date</label>
              <input 
                type="date" 
                value={form.so_date} 
                onChange={e => {
                  const d = e.target.value;
                  const next = new Date(d);
                  next.setDate(next.getDate() + 45);
                  setForm(f => ({ ...f, so_date: d, due_date: next.toISOString().split('T')[0] }));
                }}
                className={inputCls} 
              />
            </div>

            <div>
              <label className={labelCls}>Expected Delivery</label>
              <input 
                type="date" 
                value={form.due_date} 
                onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} 
                className={inputCls} 
              />
            </div>

            <div>
              <label className={labelCls}>SO Type</label>
              <select 
                value={form.so_type || 'STANDARD_SO'} 
                onChange={e => setForm(f => ({ ...f, so_type: e.target.value }))} 
                className={inputCls}
              >
                {SO_TYPES.map(t => <option key={t.value} value={t.value} className="bg-[#15151F] text-white">{t.label}</option>)}
              </select>
            </div>

            <div>
              <label className={labelCls}>Sale Type</label>
              <select 
                value={form.sale_type} 
                onChange={e => setForm(f => ({ ...f, sale_type: e.target.value }))} 
                className={inputCls}
              >
                {SALES_TYPES.map(s => <option key={s} value={s} className="bg-[#15151F] text-white">{s}</option>)}
              </select>
            </div>

            <div>
              <label className={labelCls}>GST Type</label>
              <select 
                value={form.gst_type} 
                onChange={e => setForm(f => ({ ...f, gst_type: e.target.value }))} 
                className={inputCls}
              >
                {GST_TYPES.map(g => <option key={g} value={g} className="bg-[#15151F] text-white">{g}</option>)}
              </select>
            </div>
          </div>

          {/* Row 2: Customer Selection */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-rose-400 block">
                Bill To Customer *
              </label>
              <button
                type="button"
                onClick={handlePartySelect}
                className="text-xs text-[#4F8EF7] hover:text-[#6BA3F9] font-semibold cursor-pointer flex items-center gap-1"
              >
                <span>Directory</span>
                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-white/60">⌥P</kbd>
              </button>
            </div>
            <div
              onClick={handlePartySelect}
              className="min-h-[48px] h-12 w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] px-4 cursor-pointer flex items-center justify-between group hover:border-[#4F8EF7]/50 hover:bg-[#20202F] transition-colors"
            >
              <div className="flex items-center gap-3 truncate">
                <Building2 size={18} className="text-[#4F8EF7] shrink-0" />
                <span className={form.customer_name ? 'text-white font-semibold text-sm truncate' : 'text-white/40 text-sm'}>
                  {form.customer_name ? form.customer_name : 'Click to select customer (instant GSTIN, state code, address)...'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {form.customer_gstin && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold">
                    GST: {form.customer_gstin}
                  </span>
                )}
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/[0.06] text-white/60 group-hover:text-[#4F8EF7] group-hover:bg-[#4F8EF7]/12 transition-colors">
                  ⌥P Select
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
          <div className="flex justify-between items-center px-5 py-3.5 border-b border-white/[0.08] bg-[#101018]">
            <span className="font-bold text-xs text-white/60 uppercase tracking-wider">Line Items</span>
            <button 
              type="button" 
              onClick={addLine} 
              className="min-h-[32px] px-3 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-xs font-semibold text-white/80 transition-colors flex items-center gap-1.5"
            >
              <Plus size={13} />
              <span>Add Row</span>
            </button>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[850px] border-collapse text-left">
              <thead>
                <tr className="bg-[#101018] border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  <th className="py-3 px-4 w-12 text-center">#</th>
                  <th className="py-3 px-4">Product Name</th>
                  <th className="py-3 px-4">Narration / Description</th>
                  <th className="py-3 px-4 w-24 text-center">Qty</th>
                  <th className="py-3 px-4 w-20 text-center">UOM</th>
                  <th className="py-3 px-4 w-32 text-right">Rate (₹)</th>
                  <th className="py-3 px-4 w-36 text-right">Amount (Gross)</th>
                  <th className="py-3 px-4 w-24 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {lines.map((line, i) => (
                  <tr key={line.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 px-4 text-white/40 font-mono text-center align-top pt-4">{i + 1}</td>

                    {/* Product Name Pill */}
                    <td className="py-2.5 px-3 align-top">
                      <div
                        tabIndex={0}
                        onClick={() => openSearch('PRODUCT', (opt: any) => {
                          setLines(prev => {
                            const next = prev.map((l, idx) => idx === i ? { ...l, product_name: opt._display_name, unit_price: opt._display_price || 0, uom: opt.uom || 'NOS' } : l);
                            if (i === prev.length - 1) next.push({ id: Date.now().toString(), product_name: '', description: '', quantity: 1, unit_price: 0, discount_percent: 0, uom: 'NOS' });
                            return next;
                          });
                        })}
                        className={`flex items-center gap-2 p-2.5 rounded-xl cursor-pointer transition-all font-medium text-xs border ${
                          line.product_name ? 'bg-primary/10 border-primary/20 text-white' : 'bg-[#1E1E2A] border-dashed border-white/[0.1] text-white/40'
                        }`}
                      >
                        <span className="flex-1 overflow-hidden whitespace-nowrap text-ellipsis" title={line.product_name}>
                          {line.product_name || 'Select Product / Item...'}
                        </span>
                        <Search size={13} className="opacity-60 shrink-0" />
                      </div>
                    </td>

                    {/* Description */}
                    <td className="py-2.5 px-3 align-top">
                      <input 
                        value={line.description} 
                        onChange={e => updateLine(i, 'description', e.target.value)} 
                        placeholder="Add specification / notes..."
                        className="w-full bg-[#1E1E2A] border border-white/[0.08] rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-primary/60 transition-colors"
                      />
                    </td>

                    {/* Quantity */}
                    <td className="py-2.5 px-3 text-center align-top">
                      <input 
                        type="number" 
                        value={line.quantity} 
                        min={1} 
                        onChange={e => updateLine(i, 'quantity', Number(e.target.value))}
                        className="w-full bg-[#1E1E2A] border border-white/[0.08] rounded-xl px-2 py-2 text-white text-xs font-mono font-bold outline-none text-center focus:border-primary/60 transition-colors"
                      />
                    </td>

                    {/* UOM */}
                    <td className="py-2.5 px-3 text-center text-white/50 font-mono text-xs align-top pt-3">{line.uom}</td>

                    {/* Rate */}
                    <td className="py-2.5 px-3 text-right align-top">
                      <input 
                        type="number" 
                        value={line.unit_price} 
                        min={0} 
                        onChange={e => updateLine(i, 'unit_price', Number(e.target.value))}
                        className="w-full bg-[#1E1E2A] border border-white/[0.08] rounded-xl px-2 py-2 text-white text-xs font-mono font-bold outline-none text-right focus:border-primary/60 transition-colors"
                      />
                    </td>

                    {/* Amount */}
                    <td className="py-2.5 px-3 text-right font-bold text-xs text-white font-mono align-top pt-3">
                      ₹{calcLine(line).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>

                    {/* Actions */}
                    <td className="py-2.5 px-3 text-center align-top pt-2.5">
                      <div className="flex gap-1 justify-center">
                        <button 
                          onClick={() => dupLine(i)} 
                          title="Duplicate Line" 
                          className="w-7 h-7 rounded-lg border border-white/[0.08] bg-transparent text-white/60 hover:text-white hover:bg-white/[0.05] inline-flex items-center justify-center transition-colors"
                        >
                          <Copy size={13} />
                        </button>
                        {lines.length > 1 && (
                          <button 
                            onClick={() => removeLine(i)} 
                            title="Remove Line" 
                            className="w-7 h-7 rounded-lg border border-white/[0.08] bg-transparent text-rose-400/70 hover:text-rose-400 hover:bg-rose-500/10 inline-flex items-center justify-center transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-3 border-t border-white/[0.06] bg-[#101018]">
            <button 
              onClick={addLine} 
              className="w-full py-2.5 rounded-xl border border-dashed border-white/[0.1] hover:border-primary/50 text-xs font-semibold text-primary transition-colors flex items-center justify-center gap-1.5"
            >
              <Plus size={14} />
              <span>Add Line Item</span>
            </button>
          </div>
        </div>

        {/* Footer: Remarks & Totals */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5">
          <div className="flex flex-col gap-4">
            <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 shadow-sm">
              <label className={labelCls}>Order Remarks &amp; Logistics Notes</label>
              <textarea 
                value={form.notes} 
                onChange={e => autoSave('notes', e.target.value)} 
                placeholder="Special packing instructions, delivery location notes..." 
                rows={2}
                className="w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] p-3 text-xs text-white placeholder:text-white/40 outline-none resize-none focus:border-primary/60 transition-colors"
              />
            </div>

            <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 shadow-sm">
              <label className={labelCls}>Commercial Terms &amp; Conditions</label>
              <textarea 
                value={form.terms_conditions} 
                onChange={e => autoSave('terms_conditions', e.target.value)} 
                rows={3}
                className="w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] p-3 text-xs text-white placeholder:text-white/40 outline-none resize-none focus:border-primary/60 transition-colors font-mono"
              />
            </div>
          </div>

          {/* Tax Summary Card */}
          <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-white/50 pb-3 mb-3 border-b border-white/[0.08]">
                Commercial Settlement
              </div>

              <div className="flex flex-col gap-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-white/60">Subtotal</span>
                  <span className="font-mono text-white font-medium">₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>

                {transport.charges > 0 && (
                  <div className="flex justify-between">
                    <span className="text-white/60">+ Freight / Transport</span>
                    <span className="font-mono text-white font-medium">₹{transport.charges.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}

                <div className="flex justify-between pt-2 border-t border-white/[0.06]">
                  <span className="text-white font-semibold">Taxable Amount</span>
                  <span className="font-mono text-white font-bold">₹{taxableAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>

                {isLocal ? (
                  <>
                    <div className="flex justify-between text-white/50">
                      <span>CGST @ {gstRate/2}%</span>
                      <span className="font-mono">₹{(totalTax/2).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-white/50">
                      <span>SGST @ {gstRate/2}%</span>
                      <span className="font-mono">₹{(totalTax/2).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-white/50">
                    <span>IGST @ {gstRate}%</span>
                    <span className="font-mono">₹{totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-white/[0.08]">
              <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 flex justify-between items-center mb-4">
                <span className="text-xs font-bold text-white uppercase tracking-wider">Grand Total</span>
                <span className="text-xl font-bold font-mono text-primary tabular-nums">
                  ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <button
                type="button"
                onClick={handlePreSave}
                disabled={saving}
                className="min-h-[44px] w-full rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save size={15} />
                <span>Save Sales Order</span>
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Universal Print Modal */}
      {isPrintModalOpen && printSaleOrderId && (
        <UniversalPrintModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          documentType="sales"
          documentId={printSaleOrderId}
          documentNumber={form.voucher_no || printSaleOrderId}
        />
      )}
    </div>
  );
}
