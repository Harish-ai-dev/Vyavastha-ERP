"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Save, ArrowLeft, Building2, FileText, Plus, Trash2 } from 'lucide-react';
import { useSearchStore } from '@/store/searchStore';
import { api } from '@/api/client';

const GST_TYPES = ['Local 18%', 'Local 12%', 'Local 5%', 'Local 0%', 'IGST 18%', 'IGST 12%', 'IGST 5%', 'IGST 0%'];

interface LineItem {
  id: string;
  item_id: string;
  po_item_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  unit: string;
}

const inputCls = "min-h-[44px] h-11 w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] px-3.5 text-sm font-medium text-white placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 transition-colors";
const labelCls = "text-xs font-semibold uppercase tracking-wider text-white/60 block mb-1.5";

export default function PRForm({ 
  initialSuppliers, 
  initialPOs, 
  initialMasterItems 
}: { 
  initialSuppliers?: any[], 
  initialPOs?: any[], 
  initialMasterItems?: any[] 
}) {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string | undefined;
  const isEdit = !!id;

  const { openSearch } = useSearchStore();
  const [saving, setSaving] = useState(false);
  
  const [form, setForm] = useState({
    receipt_number: '',
    purchase_order_id: '',
    supplier_id: '',
    supplier_name: '',
    receipt_date: new Date().toISOString().split('T')[0],
    vehicle_no: '',
    lr_no: '',
    transporter: '',
    tax_type: 'CGST_SGST',
    gst_type: 'Local 18%',
    notes: '',
  });

  const [lines, setLines] = useState<LineItem[]>([
    { id: '1', item_id: '', po_item_id: '', description: '', quantity: 1, unit_price: 0, unit: 'NOS' },
  ]);

  useEffect(() => {
    if (isEdit && id) {
      api.getPurchaseReceipt(id).then((data: any) => {
        if (data) {
          setForm(f => ({
            ...f,
            receipt_number: data.receipt_number || data.pr_number || '',
            purchase_order_id: data.purchase_order_id || '',
            supplier_id: data.supplier_id || '',
            supplier_name: data.supplier_name || '',
            receipt_date: data.receipt_date ? new Date(data.receipt_date).toISOString().split('T')[0] : f.receipt_date,
            vehicle_no: data.vehicle_no || '',
            lr_no: data.lr_no || '',
            transporter: data.transporter || '',
            tax_type: data.tax_type || f.tax_type,
            gst_type: data.gst_type || f.gst_type,
            notes: data.notes || '',
          }));
          if (data.items?.length) {
            setLines(data.items.map((item: any) => ({
              id: item.id || Date.now().toString() + Math.random(),
              item_id: item.item_id || '',
              po_item_id: item.po_item_id || '',
              description: item.description || item.item_name || '',
              quantity: Number(item.quantity) || 1,
              unit_price: Number(item.unit_price) || 0,
              unit: item.unit || 'NOS'
            })));
          }
        }
      }).catch(err => {
        toast.error('Failed to load Purchase Receipt');
      });
    }
  }, [isEdit, id]);

  const calcLine = (l: LineItem) => {
    return (l.quantity || 0) * (l.unit_price || 0);
  };

  const subtotal = lines.reduce((s, l) => s + calcLine(l), 0);
  const gstMatch = form.gst_type.match(/(\d+)%/);
  const gstRate = gstMatch ? parseInt(gstMatch[1]) : 0;
  const isLocal = form.gst_type.startsWith('Local');
  const totalTax = subtotal * (gstRate / 100);
  const grandTotal = subtotal + totalTax;

  const updateLine = (i: number, field: keyof LineItem, val: any) => {
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, [field]: val } : l));
  };

  const addLine = () => {
    setLines(prev => [...prev, {
      id: Date.now().toString(),
      item_id: '',
      po_item_id: '',
      description: '',
      quantity: 1,
      unit_price: 0,
      unit: 'NOS'
    }]);
  };

  const removeLine = (i: number) => {
    setLines(prev => prev.filter((_, idx) => idx !== i));
  };

  const handlePartySelect = useCallback(() => {
    openSearch('VENDOR', async (vendor: any) => {
      setForm(f => ({
        ...f, 
        supplier_id: vendor.id, 
        supplier_name: vendor._display_name
      }));
    });
  }, [openSearch]);

  const handlePOSelect = useCallback(() => {
    openSearch('PURCHASE_ORDER', async (po: any) => {
      setForm(f => ({
        ...f,
        purchase_order_id: po.id,
        supplier_id: po.vendor_id || f.supplier_id,
        supplier_name: po.vendor_name || f.supplier_name
      }));
      api.getPurchaseOrder(po.id).then((fullPo: any) => {
        if (fullPo && fullPo.items) {
          setLines(fullPo.items.map((item: any) => ({
            id: Date.now().toString() + Math.random(),
            item_id: item.item_id || '',
            po_item_id: item.id || '',
            description: item.description || item.product_name || '',
            quantity: Number(item.quantity) || 1,
            unit_price: Number(item.unit_price) || 0,
            unit: item.uom || item.unit || 'NOS'
          })));
        }
      });
    });
  }, [openSearch]);

  const handleFinalSave = async () => {
    if (!form.supplier_id) {
      toast.error('Please select a supplier');
      return;
    }
    const validLines = lines.filter(l => l.description.trim() !== '');
    if (validLines.length === 0) {
      toast.error('Please enter at least one item');
      return;
    }

    setSaving(true);
    const tid = toast.loading('Saving Goods Receipt Note...');
    try {
      const payload = {
        ...form,
        items: validLines.map(l => ({
          item_id: l.item_id || undefined,
          po_item_id: l.po_item_id || undefined,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          unit: l.unit,
        })),
        total_amount: grandTotal,
      };

      if (isEdit && id) {
        await api.updatePurchaseReceipt(id, payload);
        toast.success('Purchase Receipt updated successfully', { id: tid });
      } else {
        await api.createPurchaseReceipt(payload);
        toast.success('Purchase Receipt posted & stock updated', { id: tid });
      }
      router.push('/purchase-receipts');
    } catch (apiError) {
      toast.error('Failed to save Purchase Receipt', { id: tid });
      console.error(apiError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-20 w-full min-w-0">
      {/* ── Page Header Card ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#15151F] border border-white/[0.08] p-4 sm:p-5 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/purchase-receipts')}
            className="min-h-[44px] min-w-[44px] h-11 w-11 rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/80 hover:text-white hover:bg-white/[0.08] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            title="Return to Purchase Receipts"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                {isEdit ? 'Edit Purchase Receipt' : 'New Purchase Receipt'}
              </h1>
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {isEdit ? 'EDITING' : 'INWARD GRN'}
              </span>
              {form.receipt_number && (
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/[0.08] text-white/80 tabular-nums">
                  {form.receipt_number}
                </span>
              )}
            </div>
            <p className="text-xs text-white/60 mt-0.5">
              Goods Receipt Note (GRN) · Inward material verification, batch tracking, and inventory addition.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <FormRatingBadge context="purchase-receipt" />
          <button
            type="button"
            onClick={handleFinalSave}
            disabled={saving}
            className="min-h-[44px] h-11 px-6 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white text-xs font-semibold transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Save size={16} />
            <span>{saving ? 'Posting…' : 'Save & Update Stock'}</span>
          </button>
        </div>
      </div>

      {/* ── Main Form ── */}
      <div className="flex flex-col gap-5">
        {/* Top Metadata Card */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
          {/* Row 1: Receipt details */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div>
              <label className={labelCls}>Receipt Date</label>
              <input
                type="date"
                value={form.receipt_date}
                onChange={e => setForm(f => ({ ...f, receipt_date: e.target.value }))}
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
              <label className={labelCls}>Vehicle No.</label>
              <input
                type="text"
                value={form.vehicle_no}
                onChange={e => setForm(f => ({ ...f, vehicle_no: e.target.value }))}
                placeholder="e.g. MH 04 JK 1234"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Transporter</label>
              <input
                type="text"
                value={form.transporter}
                onChange={e => setForm(f => ({ ...f, transporter: e.target.value }))}
                placeholder="e.g. BlueDart Express"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>LR No. / Docket</label>
              <input
                type="text"
                value={form.lr_no}
                onChange={e => setForm(f => ({ ...f, lr_no: e.target.value }))}
                placeholder="e.g. 556677"
                className={inputCls}
              />
            </div>
          </div>

          {/* Row 2: Supplier and PO Selectors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  <span className={form.supplier_name ? 'text-white font-semibold text-sm truncate' : 'text-white/40 text-sm'}>
                    {form.supplier_name ? form.supplier_name : 'Click to select supplier...'}
                  </span>
                </div>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/[0.06] text-white/60 group-hover:text-[#4F8EF7] group-hover:bg-[#4F8EF7]/12 transition-colors">
                  ⌥P Select
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-emerald-400 block">
                  Against Purchase Order (Optional)
                </label>
                <button
                  type="button"
                  onClick={handlePOSelect}
                  className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer flex items-center gap-1"
                >
                  <span>Orders</span>
                  <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-white/60">⌥O</kbd>
                </button>
              </div>
              <div
                onClick={handlePOSelect}
                className="min-h-[48px] h-12 w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] px-4 cursor-pointer flex items-center justify-between group hover:border-emerald-500/50 hover:bg-[#20202F] transition-colors"
              >
                <div className="flex items-center gap-3 truncate">
                  <FileText size={18} className="text-emerald-400 shrink-0" />
                  <span className={form.purchase_order_id ? 'text-white font-semibold text-sm truncate' : 'text-white/40 text-sm'}>
                    {form.purchase_order_id ? `Linked PO: ${form.purchase_order_id}` : 'Select linked PO to auto-populate lines...'}
                  </span>
                </div>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/[0.06] text-white/60 group-hover:text-emerald-400 group-hover:bg-emerald-500/12 transition-colors">
                  ⌥O Link
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Items Table ── */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 flex justify-between items-center border-b border-white/[0.08] bg-[#101018]">
            <h3 className="text-sm font-bold text-white tracking-tight m-0">Received Items</h3>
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
                  <th className="px-4 py-3">Item Description</th>
                  <th className="px-4 py-3 w-28 text-right">Received Qty</th>
                  <th className="px-4 py-3 w-24 text-center">UOM</th>
                  <th className="px-4 py-3 w-36 text-right">Unit Rate (₹)</th>
                  <th className="px-4 py-3 w-40 text-right">Amount (₹)</th>
                  <th className="px-4 py-3 w-16 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {lines.map((line, i) => (
                  <tr key={line.id} className="border-b border-white/[0.05] hover:bg-white/[0.02] transition-colors group">
                    <td className="px-4 py-3 text-white/40 text-xs text-center font-mono">{i + 1}</td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={line.description}
                        onChange={e => updateLine(i, 'description', e.target.value)}
                        placeholder="Inward item name, specification, or batch..."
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
                        value={line.unit}
                        onChange={e => updateLine(i, 'unit', e.target.value)}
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

          {/* Table Summary Footer */}
          <div className="p-5 border-t border-white/[0.08] bg-[#101018] flex flex-col sm:flex-row items-center justify-between gap-4">
            <button
              type="button"
              onClick={addLine}
              className="text-xs font-semibold text-white/60 hover:text-white border border-white/[0.1] px-4 py-2 rounded-xl hover:bg-white/[0.04] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Add Another Row
            </button>
            <div className="flex items-center gap-6 text-xs text-white/60">
              <div>Subtotal: <strong className="text-white font-mono text-sm ml-1">₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
              <div>Tax ({gstRate}%): <strong className="text-white font-mono text-sm ml-1">₹{totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
              <div className="text-base font-bold text-white">Grand Total: <strong className="text-[#4F8EF7] font-mono text-lg ml-1">₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
