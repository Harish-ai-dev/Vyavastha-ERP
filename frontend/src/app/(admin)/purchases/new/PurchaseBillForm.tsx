"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  Plus, Trash2, Save, ArrowLeft, Truck, X,
  Building2, FileText, Printer, AlertCircle
} from 'lucide-react';
import { useSearchStore } from '@/store/searchStore';
import { api } from '@/api/client';
import { useAutoDraft } from '@/hooks/useAutoDraft';
import { DraftRestoreBanner } from '@/components/common/DraftRestoreBanner';

const GST_TYPES = ['Local 18%', 'Local 12%', 'Local 5%', 'Local 0%', 'IGST 18%', 'IGST 12%', 'IGST 5%', 'IGST 0%'];
const DEFAULT_TERMS = `1. Payment is due within 15 days.\n2. Goods once received will be subject to QC inspection.\n3. Subject to local jurisdiction.`;

interface LineItem {
  id: string;
  product_name: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  uom: string;
}

const inputCls = "min-h-[44px] h-11 w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] px-3.5 text-sm font-medium text-white placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 transition-colors";
const labelCls = "text-xs font-semibold uppercase tracking-wider text-white/60 block mb-1.5";

export default function PurchaseBillForm({ initialVendors, initialMasterItems }: { initialVendors: any[], initialMasterItems: any[] }) {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string | undefined;
  const isEdit = !!id;

  const { openSearch } = useSearchStore();

  const [saving, setSaving] = useState(false);
  const [transportOpen, setTransportOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [form, setForm] = useState({
    voucher_no: '',
    purchase_type: 'Direct Purchase',
    gst_type: 'Local 18%',
    vendor_id: '',
    vendor_name: '',
    vendor_gstin: '',
    vendor_address: '',
    po_date: new Date().toISOString().split('T')[0],
    due_date: (() => { const d = new Date(); d.setDate(d.getDate() + 45); return d.toISOString().split('T')[0]; })(),
    place_of_supply: '',
    notes: '',
    terms_conditions: DEFAULT_TERMS,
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
  const isDirty = useMemo(() => Boolean(form.vendor_id || lines.some(l => l.product_name)), [form.vendor_id, lines]);

  const {
    hasDraft,
    draftTimestamp,
    lastAutoSaved,
    restoreDraft,
    discardDraft,
    clearDraftOnSave,
  } = useAutoDraft({
    key: 'purchase_bill',
    currentState: draftState,
    isEdit,
    isDirty,
    onRestore: (draft: any) => {
      if (draft?.form) setForm(draft.form);
      if (draft?.lines?.length) setLines(draft.lines);
      if (draft?.transport) setTransport(draft.transport);
      toast.success('Unsaved Purchase Bill draft restored!', { icon: '📋' });
    },
  });

  useEffect(() => {
    if (isEdit && id) {
      api.getPurchaseInvoice(id).then((data: any) => {
        if (data) {
          setForm(f => ({
            ...f,
            voucher_no: data.voucher_no || data.bill_number || '',
            vendor_id: data.vendor_id || '',
            vendor_name: data.vendor_name || '',
            vendor_gstin: data.vendor_gstin || '',
            vendor_address: data.vendor_address || '',
            po_date: data.bill_date ? new Date(data.bill_date).toISOString().split('T')[0] : f.po_date,
            due_date: data.due_date ? new Date(data.due_date).toISOString().split('T')[0] : f.due_date,
            gst_type: data.gst_type || f.gst_type,
            notes: data.notes || '',
            terms_conditions: data.terms_conditions || DEFAULT_TERMS,
          }));
          if (data.items?.length) {
            setLines(data.items.map((item: any) => ({
              id: item.id || Date.now().toString() + Math.random(),
              product_name: item.product_name || item.item_name || '',
              description: item.description || '',
              quantity: Number(item.quantity) || 1,
              unit_price: Number(item.unit_price) || 0,
              discount_percent: Number(item.discount_percent) || 0,
              uom: item.uom || 'NOS'
            })));
          }
        }
      }).catch(err => {
        setNotFound(true);
        toast.error('Failed to load Purchase Bill');
      });
    }
  }, [isEdit, id]);

  const calcLine = (l: LineItem) => {
    const base = (l.quantity || 0) * (l.unit_price || 0);
    return base - base * ((l.discount_percent || 0) / 100);
  };

  const subtotal = lines.reduce((s, l) => s + calcLine(l), 0);
  const gstMatch = form.gst_type.match(/(\d+)%/);
  const gstRate = gstMatch ? parseInt(gstMatch[1]) : 0;
  const isLocal = form.gst_type.startsWith('Local');
  const taxableAmt = subtotal + Number(transport.charges || 0);
  const totalTax = taxableAmt * (gstRate / 100);
  const grandTotal = taxableAmt + totalTax;

  const updateLine = (i: number, field: keyof LineItem, val: any) => {
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, [field]: val } : l));
  };

  const addLine = useCallback(() => {
    setLines(prev => [...prev, {
      id: Date.now().toString(),
      product_name: '',
      description: '',
      quantity: 1,
      unit_price: 0,
      discount_percent: 0,
      uom: 'NOS'
    }]);
  }, []);

  const removeLine = (i: number) => {
    setLines(prev => prev.filter((_, idx) => idx !== i));
  };

  const handlePartySelect = useCallback(() => {
    openSearch('VENDOR', async (vendor: any) => {
      setForm(f => ({
        ...f, 
        vendor_id: vendor.id, 
        vendor_name: vendor._display_name,
        vendor_gstin: vendor.gstin || '',
        vendor_address: vendor.address || '',
        place_of_supply: vendor.state_code || f.place_of_supply,
      }));
    });
  }, [openSearch]);

  const handlePreSave = async () => {
    if (!form.vendor_id) {
      toast.error('Please select a supplier / vendor');
      return;
    }
    const validLines = lines.filter(l => l.product_name.trim() !== '');
    if (validLines.length === 0) {
      toast.error('Please enter at least one product row');
      return;
    }

    setSaving(true);
    const tid = toast.loading('Saving Purchase Bill...');
    try {
      const payload = {
        ...form,
        bill_number: form.voucher_no || undefined,
        bill_date: form.po_date,
        items: validLines.map(l => ({
          product_name: l.product_name,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          discount_percent: l.discount_percent,
          uom: l.uom,
        })),
        transport_charges: Number(transport.charges || 0),
        taxable_amount: taxableAmt,
        tax_amount: totalTax,
        grand_total: grandTotal,
      };

      if (isEdit && id) {
        await api.updatePurchaseInvoice(id, payload);
        clearDraftOnSave();
        toast.success('Purchase Bill updated successfully', { id: tid });
      } else {
        await api.createPurchaseInvoice(payload);
        clearDraftOnSave();
        toast.success('Purchase Bill recorded successfully', { id: tid });
      }
      router.push('/purchases');
    } catch (apiError) {
      toast.error('Failed to save Purchase Bill', { id: tid });
      console.error(apiError);
    } finally {
      setSaving(false);
    }
  };

  if (notFound) {
    return (
      <div className="flex flex-col items-center justify-center p-20 min-h-[60vh] text-center">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-4">
          <AlertCircle size={32} />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Purchase Bill Not Found</h2>
        <p className="text-xs text-white/50 mb-6 max-w-sm">
          The requested Purchase Bill could not be located or has been archived.
        </p>
        <button 
          onClick={() => router.push('/purchases')}
          className="min-h-[44px] px-5 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-xs flex items-center gap-2"
        >
          <ArrowLeft size={16} /> Return to Purchase Bills
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-20 w-full min-w-0">
      {/* Draft Restore Notification Banner */}
      <DraftRestoreBanner
        hasDraft={hasDraft}
        draftTimestamp={draftTimestamp}
        onRestore={restoreDraft}
        onDiscard={discardDraft}
        documentType="Purchase Bill"
      />

      {/* ── Page Header Card ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#15151F] border border-white/[0.08] p-4 sm:p-5 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/purchases')}
            className="min-h-[44px] min-w-[44px] h-11 w-11 rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/80 hover:text-white hover:bg-white/[0.08] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            title="Return to Purchase Bills"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                {isEdit ? 'Edit Purchase Bill' : 'New Purchase Bill'}
              </h1>
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase bg-amber-500/10 border border-amber-500/20 text-amber-400">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                {isEdit ? 'EDITING' : 'PROCUREMENT'}
              </span>
              {form.voucher_no && (
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/[0.08] text-white/80 tabular-nums">
                  {form.voucher_no}
                </span>
              )}
            </div>
            <p className="text-xs text-white/60 mt-0.5">
              Inward Vendor Bill · Record supplier invoices, inventory arrivals, and ITC claims.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <FormRatingBadge context="purchase" />
          <button
            type="button"
            onClick={handlePreSave}
            disabled={saving}
            className="min-h-[44px] h-11 px-6 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white text-xs font-semibold transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Save size={16} />
            <span>{saving ? 'Saving…' : 'Save Purchase Bill'}</span>
            <kbd className="hidden sm:inline-flex text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/20 text-white font-bold">⌘S</kbd>
          </button>
        </div>
      </div>

      {/* ── Main Form ── */}
      <div className="flex flex-col gap-5">
        {/* Top Metadata Card */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
          {/* Row 1: Document details */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>Supplier Bill / Inv #</label>
              <input
                type="text"
                value={form.voucher_no}
                onChange={e => setForm(f => ({ ...f, voucher_no: e.target.value }))}
                placeholder="e.g. SUP-INV-9921"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Bill Date</label>
              <input
                type="date"
                value={form.po_date}
                onChange={e => {
                  const d = e.target.value;
                  const next = new Date(d);
                  next.setDate(next.getDate() + 45);
                  setForm(f => ({ ...f, po_date: d, due_date: next.toISOString().split('T')[0] }));
                }}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>GST Type</label>
              <select
                value={form.gst_type}
                onChange={e => setForm(f => ({ ...f, gst_type: e.target.value }))}
                className={inputCls}
              >
                {GST_TYPES.map(g => <option key={g} value={g} className="bg-[#1E1E2A] text-white">{g}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Due Date</label>
              <input
                type="date"
                value={form.due_date}
                onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>

          {/* Row 2: Vendor Selection */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-rose-400 block">
                Supplier / Vendor *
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
                <span className={form.vendor_name ? 'text-white font-semibold text-sm truncate' : 'text-white/40 text-sm'}>
                  {form.vendor_name ? form.vendor_name : 'Click to select supplier (instant GSTIN, state code, address)...'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {form.vendor_gstin && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold">
                    GST: {form.vendor_gstin}
                  </span>
                )}
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/[0.06] text-white/60 group-hover:text-[#4F8EF7] group-hover:bg-[#4F8EF7]/12 transition-colors">
                  ⌥P Select
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Line Items Table ── */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 flex justify-between items-center border-b border-white/[0.08] bg-[#101018]">
            <h3 className="text-sm font-bold text-white tracking-tight m-0">Purchase Items</h3>
            <button
              type="button"
              onClick={addLine}
              className="bg-primary/20 text-primary hover:bg-primary/30 border border-primary/30 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus size={14} /> Add Row
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-[#101018] border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  <th className="px-4 py-3 w-12 text-center">#</th>
                  <th className="px-4 py-3 w-4/12">Product / Item</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 w-28 text-right">Qty</th>
                  <th className="px-4 py-3 w-20 text-center">UOM</th>
                  <th className="px-4 py-3 w-36 text-right">Rate (₹)</th>
                  <th className="px-4 py-3 w-40 text-right">Amount (₹)</th>
                  <th className="px-4 py-3 w-16 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {lines.map((line, i) => (
                  <tr key={line.id} className="border-b border-white/[0.05] hover:bg-white/[0.02] transition-colors group">
                    <td className="px-4 py-3 text-white/40 text-xs text-center font-mono">{i + 1}</td>
                    <td className="px-3 py-2">
                      <div
                        onClick={() => {
                          openSearch('PRODUCT', (item: any) => {
                            const val = item._display_name || item.item_name || item.name || item.id;
                            setLines(prev => {
                              const next = prev.map((l, idx) => idx === i ? { ...l, product_name: val, unit_price: item.purchase_price || item.unit_price || item.standard_rate || 0, uom: item.stock_uom || item.uom || 'NOS' } : l);
                              if (val && i === prev.length - 1) next.push({ id: Date.now().toString(), product_name: '', description: '', quantity: 1, unit_price: 0, discount_percent: 0, uom: 'NOS' });
                              return next;
                            });
                          });
                        }}
                        className={`${inputCls} cursor-pointer flex items-center justify-between`}
                      >
                        <span className={line.product_name ? 'text-white font-semibold truncate' : 'text-white/40 truncate'}>
                          {line.product_name || 'Select Product...'}
                        </span>
                        <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-white/50 shrink-0">Enter</kbd>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={line.description}
                        onChange={e => updateLine(i, 'description', e.target.value)}
                        placeholder="Add specification or batch..."
                        className={inputCls}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={1}
                        value={line.quantity || ''}
                        onChange={e => updateLine(i, 'quantity', Number(e.target.value))}
                        className={`${inputCls} text-right font-mono`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={line.uom}
                        onChange={e => updateLine(i, 'uom', e.target.value)}
                        className={`${inputCls} text-center font-mono`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={line.unit_price || ''}
                        onChange={e => updateLine(i, 'unit_price', Number(e.target.value))}
                        className={`${inputCls} text-right font-mono`}
                      />
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-bold text-white font-mono">
                      {calcLine(line).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLine(i)}
                          className="p-1.5 rounded-lg text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Remove item"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Tax Summary and Remarks ── */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5">
          <div className="flex flex-col gap-4">
            <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 shadow-sm">
              <label className={labelCls}>Notes / Remarks</label>
              <textarea
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Reference purchase requisition, inward challan, or remarks..."
                rows={2}
                className="w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] p-3 text-sm font-medium text-white placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] resize-none"
              />
            </div>

            <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 shadow-sm">
              <label className={labelCls}>Terms & Conditions</label>
              <textarea
                value={form.terms_conditions}
                onChange={e => setForm(f => ({ ...f, terms_conditions: e.target.value }))}
                rows={3}
                className="w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] p-3 text-sm font-medium text-white placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] resize-none"
              />
            </div>
          </div>

          <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="text-xs font-bold text-white uppercase tracking-wider pb-3 mb-4 border-b border-white/[0.08]">
                Settlement &amp; Tax Calculation
              </div>

              <div className="flex flex-col gap-2.5 text-sm">
                <div className="flex justify-between items-center py-1">
                  <span className="text-white/50 font-medium">Subtotal</span>
                  <span className="text-white font-semibold font-mono">₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>

                <div className="flex justify-between items-center py-1">
                  <span className="text-white/50 font-medium">Transport / Freight</span>
                  <input
                    type="number"
                    value={transport.charges || ''}
                    onChange={e => setTransport(t => ({ ...t, charges: Number(e.target.value) }))}
                    placeholder="0.00"
                    className="w-28 text-right px-2.5 py-1 rounded-lg border border-white/[0.08] bg-[#1E1E2A] text-white font-mono text-xs focus:outline-none focus:border-[#4F8EF7]"
                  />
                </div>

                <div className="h-px bg-white/[0.08] my-1" />

                <div className="flex justify-between items-center py-1 font-semibold">
                  <span className="text-white">Taxable Amount</span>
                  <span className="text-white font-mono">₹{taxableAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>

                {isLocal ? (
                  <>
                    <div className="flex justify-between items-center text-xs text-white/50 py-0.5">
                      <span>CGST @ {gstRate / 2}%</span>
                      <span className="text-white font-mono font-medium">₹{(totalTax / 2).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs text-white/50 py-0.5">
                      <span>SGST @ {gstRate / 2}%</span>
                      <span className="text-white font-mono font-medium">₹{(totalTax / 2).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between items-center text-xs text-white/50 py-0.5">
                    <span>IGST @ {gstRate}%</span>
                    <span className="text-white font-mono font-medium">₹{totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-white/[0.08]">
              <div className="p-4 bg-primary/10 border border-primary/20 rounded-xl flex justify-between items-center mb-4">
                <div className="text-xs font-bold text-white uppercase tracking-wider">Grand Total</div>
                <div className="text-xl font-black font-mono text-[#4F8EF7]">
                  ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>

              <button
                type="button"
                onClick={handlePreSave}
                disabled={saving}
                className="w-full py-3 bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white font-bold text-sm rounded-xl cursor-pointer flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50"
              >
                <Save size={16} />
                <span>{saving ? 'Saving...' : 'Save Purchase Bill'}</span>
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
