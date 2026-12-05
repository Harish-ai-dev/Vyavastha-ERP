"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { Plus, Save, ArrowLeft, CreditCard, Banknote, Wallet, Smartphone, Building2 } from 'lucide-react';
import { useSearchStore } from '@/store/searchStore';
import { api } from '@/api/client';
import { LineItemsTable } from '@/components/invoice/LineItemsTable';
import { useLineItems } from '@/hooks/useLineItems';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';
import { useAutoDraft } from '@/hooks/useAutoDraft';
import { DraftRestoreBanner } from '@/components/common/DraftRestoreBanner';
import { TransportModal, AdjustmentModal, SettlementModal } from '@/components/invoice/InvoiceModals';
import UniversalPrintModal from '@/components/UniversalPrintModal';

// Zod validation schema for invoice line items
const lineItemSchema = z.object({
  product_name: z.string().min(1, 'Product name is required'),
  description: z.string().optional(),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unit_price: z.number().min(0, 'Unit price cannot be negative'),
  discount_percent: z.number().min(0).max(100, 'Discount must be 0-100%'),
  uom: z.string().optional(),
});

const invoiceFormSchema = z.object({
  customer_id: z.string().min(1, 'Customer is required'),
  invoice_type: z.string().min(1, 'Invoice type is required'),
  gst_type: z.string().min(1, 'GST type is required'),
  items: z.array(lineItemSchema).min(1, 'At least one line item is required'),
});

const PAYMENT_MODES = [
  { value: 'CREDIT', label: 'Credit', icon: CreditCard },
  { value: 'CASH', label: 'Cash', icon: Banknote },
  { value: 'BANK', label: 'Bank Transfer', icon: Wallet },
  { value: 'UPI', label: 'UPI', icon: Smartphone },
];
const INVOICE_TYPES = [
  { value: 'TAX_INVOICE', label: 'TAX INVOICE' },
  { value: 'PROFORMA', label: 'PROFORMA' },
  { value: 'BILL_OF_SUPPLY', label: 'BILL OF SUPPLY' },
  { value: 'RETAIL', label: 'RETAIL INVOICE' },
];
const SALE_TYPES = ['Direct Sale', 'Sale on Approval', 'Against Delivery Challan', 'Against Sales Order'];
const GST_TYPES = ['Local 18%', 'Local 12%', 'Local 5%', 'Local 0%', 'IGST 18%', 'IGST 12%', 'IGST 5%', 'IGST 0%'];
const DEFAULT_TERMS = `1. Payment is due within 15 days of invoice date.\n2. Goods once sold cannot be returned.\n3. Delayed payment attracts 18% p.a. interest.`;

interface LineItem {
  id: string;
  product_name: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  uom: string;
}

export default function InvoiceForm({ initialCustomers, initialMasterItems }: { initialCustomers: any[]; initialMasterItems: any[] }) {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string | undefined;
  const isEdit = !!id;
  const readOnly = false; // Add this to fix ReferenceError
  const { openSearch } = useSearchStore();

  const [saving, setSaving] = useState(false);
  const [transportOpen, setTransportOpen] = useState(false);
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [adjustment, setAdjustment] = useState({ amount: 0, reason: '' });
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [settlement, setSettlement] = useState({ amount_paid: 0, payment_mode: 'CREDIT', reference: '' });
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printInvoiceId, setPrintInvoiceId] = useState<string | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [series, setSeries] = useState('MAIN');

  const [sysSettings, setSysSettings] = useState<any>(null);
  const [einvoicePrompt, setEinvoicePrompt] = useState(false);
  const [einvoiceShown, setEinvoiceShown] = useState(false);
  const debounce = useRef<NodeJS.Timeout | null>(null);

  const [form, setForm] = useState({
    invoice_type: 'TAX_INVOICE',
    voucher_no: '',
    sale_type: 'Direct Sale',
    gst_type: 'Local 18%',
    customer_id: '',
    customer_name: '',
    customer_gstin: '',
    customer_address: '',
    payment_mode: 'CREDIT',
    payment_narration: '',
    invoice_date: new Date().toISOString().split('T')[0],
    due_date: (() => { const d = new Date(); d.setDate(d.getDate() + 45); return d.toISOString().split('T')[0]; })(),
    place_of_supply: '',
    notes: '',
    terms_conditions: DEFAULT_TERMS,
    generate_einvoice: false,
  });

  const [transport, setTransport] = useState({
    transporter_name: '', vehicle_number: '', lr_number: '', charges: 0, delivery_date: '',
  });

  const { lines, setLines, addLine, calcLine, subtotal } = useLineItems<LineItem>(
    [{ id: '1', product_name: '', description: '', quantity: 1, unit_price: 0, discount_percent: 0, uom: 'NOS' }],
    { product_name: '', description: '', quantity: 1, unit_price: 0, discount_percent: 0, uom: 'NOS' }
  );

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
    key: 'sales_invoice',
    currentState: draftState,
    isEdit,
    isDirty,
    onRestore: (draft: any) => {
      if (draft?.form) setForm(draft.form);
      if (draft?.lines?.length) setLines(draft.lines);
      if (draft?.transport) setTransport(draft.transport);
      toast.success('Unsaved draft restored successfully!', { icon: '📋' });
    },
  });

  // Optical Keyboard-Wedge Barcode Gun Integration (< 50ms burst detection)
  useBarcodeScanner({
    autoResolveBackend: true,
    onScan: (scannedCode, itemData) => {
      if (itemData) {
        toast.success(`Scanned: ${itemData.name} (${itemData.item_id || scannedCode})`, { icon: '🎯' });
        setLines(prev => {
          const hasEmptyOnly = prev.length === 1 && !prev[0].product_name;
          const newLine: LineItem = {
            id: String(Date.now()),
            product_name: itemData.name || itemData.item_id || scannedCode,
            description: itemData.description || itemData.name || '',
            quantity: 1,
            unit_price: Number(itemData.selling_price || itemData.price || 0),
            discount_percent: 0,
            uom: itemData.unit || 'NOS',
          };
          return hasEmptyOnly ? [newLine] : [...prev, newLine];
        });
      } else {
        toast.success(`Scanned barcode: ${scannedCode}`, { icon: '📦' });
        setLines(prev => {
          const hasEmptyOnly = prev.length === 1 && !prev[0].product_name;
          const newLine: LineItem = {
            id: String(Date.now()),
            product_name: `Scanned Item (${scannedCode})`,
            description: `Barcode: ${scannedCode}`,
            quantity: 1,
            unit_price: 0,
            discount_percent: 0,
            uom: 'NOS',
          };
          return hasEmptyOnly ? [newLine] : [...prev, newLine];
        });
      }
    },
  });

  useEffect(() => {
    if (!isEdit) {
      api.getSettings()
        .then(settings => {
          setSysSettings(settings);
          if (settings?.terms_invoice) setForm(f => ({ ...f, terms_conditions: settings.terms_invoice }));
        })
        .catch(console.error);
    }
    const temp = localStorage.getItem('temp_invoice_data');
    if (temp) {
      try {
        const data = JSON.parse(temp);
        if (data.customer_id) setForm(f => ({ ...f, customer_id: data.customer_id, customer_name: data.customer_name || '', notes: data.notes || f.notes }));
        if (data.lines?.length > 0) {
          setLines(data.lines.map((l: any, i: number) => ({
            id: Date.now().toString() + i,
            product_name: l.product_name || l.description || 'Converted Item',
            description: l.description || '',
            quantity: Number(l.quantity) || 1,
            unit_price: Number(l.unit_price || l.rate) || 0,
            discount_percent: Number(l.discount_percent || l.discount) || 0,
            uom: l.uom || 'NOS',
          })));
        }
      } catch (e) {}
      localStorage.removeItem('temp_invoice_data');
    }
  }, [isEdit]);

  useEffect(() => {
    let mounted = true;
    if (isEdit && id) {
      (async () => {
        try {
          const data: any = await api.getInvoice(id);
          if (mounted && data) {
            setForm(f => ({
              ...f,
              invoice_type: data.invoice_type || 'TAX_INVOICE',
              voucher_no: data.voucher_no || data.invoice_number || '',
              sale_type: data.sale_type || f.sale_type,
              customer_id: data.customer_id || f.customer_id,
              customer_name: data.customer_name || f.customer_name,
              customer_gstin: data.customer_gstin || f.customer_gstin,
              customer_address: data.customer_address || f.customer_address,
              place_of_supply: data.place_of_supply || f.place_of_supply,
              notes: data.notes || f.notes,
              terms_conditions: data.terms_conditions || f.terms_conditions,
              invoice_date: data.invoice_date || f.invoice_date,
              payment_mode: data.payment_mode || f.payment_mode,
              payment_narration: data.payment_narration || f.payment_narration,
            }));
            const items = data.invoice_items || data.items || data.lines || [];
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
            if (data.adjustment) setAdjustment({ amount: Number(data.adjustment.amount) || 0, reason: data.adjustment.reason || '' });
          }
        } catch (e) { if (mounted) toast.error('Failed to load invoice'); }
      })();
    }
    return () => { mounted = false; };
  }, [isEdit, id]);

  const taxableAmt = subtotal + (transport.charges || 0);
  const gstMatch = form.gst_type.match(/(\d+)%/);
  const gstRate = gstMatch ? parseInt(gstMatch[1]) : 0;
  const isLocal = form.gst_type.startsWith('Local');
  const totalTax = taxableAmt * (gstRate / 100);
  const grandTotal = taxableAmt + totalTax + (adjustment.amount || 0);

  useEffect(() => {
    if (grandTotal > 50000 && !einvoiceShown && !form.generate_einvoice) {
      setEinvoiceShown(true); setEinvoicePrompt(true);
    }
  }, [grandTotal]);

  useEffect(() => () => { if (debounce.current) clearTimeout(debounce.current); }, []);

  const autoSave = (field: 'notes' | 'terms_conditions', val: string) => {
    setForm(f => ({ ...f, [field]: val }));
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => toast.success('Draft auto-saved', { icon: '💾', id: 'autosave' }), 1500);
  };

  const handlePartySelect = useCallback(() => {
    openSearch('CUSTOMER', async (cust: any) => {
      setForm(f => ({
        ...f,
        customer_id: cust.id,
        customer_name: cust._display_name,
        customer_gstin: cust.gstin || '',
        customer_address: cust.address || '',
        place_of_supply: cust.state_code || f.place_of_supply,
      }));
    });
  }, [openSearch]);

  const handlePreSave = useCallback(() => {
    // Validate with Zod schema
    const validationData = {
      customer_id: form.customer_id,
      invoice_type: form.invoice_type,
      gst_type: form.gst_type,
      items: lines.filter((l: LineItem) => l.product_name?.trim()).map((l: LineItem) => ({
        product_name: (l.product_name || '').trim(),
        description: (l.description || '').trim(),
        quantity: Number(l.quantity) || 0,
        unit_price: Number(l.unit_price) || 0,
        discount_percent: Number(l.discount_percent) || 0,
        uom: l.uom || 'NOS',
      })),
    };

    const result = invoiceFormSchema.safeParse(validationData);
    if (!result.success) {
      const firstError = result.error.issues[0];
      toast.error(firstError.message);
      return;
    }

    setTransportOpen(true);
  }, [form.customer_id, form.invoice_type, form.gst_type, lines]);

  const handleFinalSave = async () => {
    setSettlementOpen(false);
    setSaving(true);
    const tid = toast.loading('Saving invoice...', { icon: '🔄' });
    const validLines = lines.filter((l: LineItem) => l.product_name?.trim());
    const cleanedLines = validLines.map((l: LineItem) => {
      const pName = (l.product_name || '').trim();
      const pDesc = (l.description || '').trim();
      return { ...l, description: pDesc || pName, quantity: Number(l.quantity) || 1, unit_price: Number(l.unit_price) || 0 };
    });
    const taxType = form.gst_type.includes('IGST') ? 'IGST' : 'CGST_SGST';
    const payload = { ...form, invoice_number: form.voucher_no || undefined, invoice_type: form.invoice_type || 'TAX_INVOICE', tax_type: taxType, items: cleanedLines, transport, adjustment, gross_total: grandTotal, amount_paid: settlement.amount_paid, payment_mode: settlement.payment_mode, payment_reference: settlement.reference };
    let targetId = id && id !== 'new' ? id : '';
    try {
      if (isEdit && id) {
        const res: any = await api.updateInvoice(id, payload);
        targetId = String(res?.id || id);
      } else {
        const res: any = await api.createInvoice(payload);
        targetId = String(res?.id || res?.invoice_number || '');
      }
      toast.success('Invoice saved!', { id: tid, icon: '✅' });
      clearDraftOnSave();
      setSaving(false);
      if (targetId) {
        setPrintInvoiceId(targetId);
        setIsPrintModalOpen(true);
      }
    } catch (e: any) {
      const errMsg = e?.message || 'Failed to save invoice. Please verify all required fields.';
      toast.error(errMsg, { id: tid });
      setSaving(false);
    }
  };

  useKeyboardShortcuts({
    onSave: () => setTransportOpen(true),
    onPrint: () => setIsPrintModalOpen(true),
    onAddRow: addLine,
    onSelectParty: handlePartySelect,
    validatePreSave: () => {
      if (!form.customer_id) return 'Please select a party first';
      if (lines.some((l: LineItem) => !l.product_name)) return 'All rows need a product';
      return null;
    },
  });

  const inputCls = "min-h-[44px] h-11 w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] px-3.5 text-sm font-medium text-white placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 transition-colors";
  const labelCls = "text-xs font-semibold uppercase tracking-wider text-white/60 block mb-1.5";

  return (
    <div className="w-full max-w-[1500px] mx-auto pb-16">

      {/* LOADING OVERLAY */}
      {saving && (
        <div className="fixed inset-0 bg-[#0B0B12]/80 backdrop-blur-md z-[9999] flex items-center justify-center">
          <div className="bg-[#15151F] border border-white/[0.1] rounded-2xl px-8 py-6 flex items-center gap-4 shadow-2xl">
            <div className="w-6 h-6 border-2 border-[#4F8EF7] border-t-transparent rounded-full animate-spin" />
            <span className="text-base font-bold text-white">Saving Sales Invoice...</span>
          </div>
        </div>
      )}

      {/* Modals */}
      <TransportModal open={transportOpen} setOpen={setTransportOpen} transport={transport} setTransport={setTransport} onSave={() => { setTransportOpen(false); setSettlementOpen(true); }} readOnly={readOnly} />
      <SettlementModal open={settlementOpen} setOpen={setSettlementOpen} settlement={settlement} setSettlement={setSettlement} grandTotal={grandTotal} onSave={handleFinalSave} />
      <AdjustmentModal open={adjustmentOpen} setOpen={setAdjustmentOpen} adjustment={adjustment} setAdjustment={setAdjustment} />

      {/* Draft Restore Notification Banner */}
      <DraftRestoreBanner
        hasDraft={hasDraft}
        draftTimestamp={draftTimestamp}
        onRestore={restoreDraft}
        onDiscard={discardDraft}
        documentType="Sales Invoice"
      />

      {/* ── Page Header Card ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#15151F] border border-white/[0.08] p-4 sm:p-5 rounded-2xl shadow-sm mb-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/invoices')}
            className="min-h-[44px] min-w-[44px] h-11 w-11 rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/80 hover:text-white hover:bg-white/[0.08] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            title="Return to Invoices"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                {isEdit ? 'Edit Invoice' : 'New Sales Invoice'}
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
              GST Tax Invoice · Configure party, line items, and settlement terms.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <FormRatingBadge context="invoice" />
          <button
            type="button"
            onClick={handlePreSave}
            disabled={saving}
            className="min-h-[44px] h-11 px-6 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white text-xs font-semibold transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Save size={16} />
            <span>{saving ? 'Saving…' : 'Save Invoice'}</span>
            <kbd className="hidden sm:inline-flex text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/20 text-white font-bold">⌘S</kbd>
          </button>
        </div>
      </div>

      {/* ── Main Form ── */}
      <div className="flex flex-col gap-5">

        {/* Top Metadata Card */}
        <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
          {/* Row 1: Document details */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            <div>
              <label className={labelCls}>Series</label>
              <input
                type="text"
                value={series}
                onChange={e => setSeries(e.target.value)}
                placeholder="MAIN"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Invoice No.</label>
              <input
                type="text"
                value={
                  sysSettings && (form.invoice_type === 'PROFORMA' ? sysSettings.proforma_method : sysSettings.invoice_method) === 'Automatic'
                    ? (form.invoice_type === 'PROFORMA' ? `${sysSettings.proforma_prefix ?? 'PI-'}${sysSettings.proforma_sequence || 1000}` : `${sysSettings.invoice_prefix ?? 'INV-'}${sysSettings.invoice_sequence || 1000}`)
                    : (form.voucher_no || '')
                }
                onChange={e => {
                  if (!sysSettings || (form.invoice_type === 'PROFORMA' ? sysSettings.proforma_method : sysSettings.invoice_method) !== 'Automatic') {
                    setForm(f => ({ ...f, voucher_no: e.target.value }));
                  }
                }}
                readOnly={sysSettings ? (form.invoice_type === 'PROFORMA' ? sysSettings.proforma_method === 'Automatic' : sysSettings.invoice_method === 'Automatic') : true}
                placeholder="Auto Generated"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Invoice Type</label>
              <select value={form.invoice_type || 'TAX_INVOICE'} onChange={e => setForm(f => ({ ...f, invoice_type: e.target.value }))} className={inputCls}>
                {INVOICE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Sale Type</label>
              <select value={form.sale_type} onChange={e => setForm(f => ({ ...f, sale_type: e.target.value }))} className={inputCls}>
                {SALE_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Invoice Date</label>
              <input
                type="date" value={form.invoice_date}
                onChange={e => { const d = e.target.value; const next = new Date(d); next.setDate(next.getDate() + 45); setForm(f => ({ ...f, invoice_date: d, due_date: next.toISOString().split('T')[0] })); }}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>GST Type</label>
              <select value={form.gst_type} onChange={e => setForm(f => ({ ...f, gst_type: e.target.value }))} className={inputCls}>
                {GST_TYPES.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Due Date</label>
              <input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} className={inputCls} />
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

          {/* Row 3: Narration */}
          <div>
            <label className={labelCls}>Payment / Voucher Narration</label>
            <input
              type="text"
              value={form.payment_narration}
              onChange={e => setForm(f => ({ ...f, payment_narration: e.target.value }))}
              placeholder="Cheque #123456 / Bank Ref / Against PO…"
              className={inputCls}
            />
          </div>
        </div>

        {/* ── Line Items ── */}
        <LineItemsTable
          lines={lines} setLines={setLines} openSearch={openSearch} calcLine={calcLine}
          subtotal={subtotal} transport={transport} adjustment={adjustment}
          taxableAmt={taxableAmt} isLocal={isLocal} gstRate={gstRate}
          totalTax={totalTax} grandTotal={grandTotal}
          setAdjustmentOpen={setAdjustmentOpen} setTransportOpen={setTransportOpen}
        />

        {/* ── Remarks & Terms & Conditions Side-by-Side ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 shadow-sm">
            <label className={labelCls}>Remarks / Internal Notes</label>
            <textarea
              value={form.notes}
              onChange={e => autoSave('notes', e.target.value)}
              placeholder="Add any internal remarks or dispatch notes here…"
              rows={4}
              className="w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] p-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 resize-y transition-colors"
            />
          </div>

          <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 shadow-sm">
            <label className={labelCls}>Terms &amp; Conditions</label>
            <textarea
              value={form.terms_conditions}
              onChange={e => autoSave('terms_conditions', e.target.value)}
              rows={4}
              className="w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] p-3 text-xs font-mono text-white/90 placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 resize-y transition-colors leading-relaxed"
            />
          </div>
        </div>

      </div>

      <UniversalPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        documentType="invoices"
        documentId={printInvoiceId || id || ''}
        documentNumber={form.voucher_no || ''}
      />
    </div>
  );
}