"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Receipt } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/api/client";
import { DataPageHeader } from "@/components/DataPageHeader";

interface PartyOption {
  id: string;
  legal_name?: string;
  party_name?: string;
  name?: string;
}

interface InvoiceOption {
  id: string;
  party_id?: string;
  customer_id?: string;
  invoice_number?: string;
  voucher_no?: string;
}

export default function NewCreditNotePage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<PartyOption[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    party_id: "",
    invoice_id: "",
    note_date: new Date().toISOString().split("T")[0],
    reason: "SALES_RETURN",
    taxable_amount: "0",
    cgst_amount: "0",
    sgst_amount: "0",
    igst_amount: "0",
    notes: "",
  });

  useEffect(() => {
    Promise.all([
      api.getCustomers(500).catch(() => []),
      api.getInvoices(100).catch(() => []),
    ]).then(([custs, invs]) => {
      setCustomers(Array.isArray(custs) ? custs : []);
      setInvoices(Array.isArray(invs) ? invs : []);
    });
  }, []);

  const grandTotal =
    (Number(form.taxable_amount) || 0) +
    (Number(form.cgst_amount) || 0) +
    (Number(form.sgst_amount) || 0) +
    (Number(form.igst_amount) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.party_id) {
      toast.error("Please select a customer");
      return;
    }
    if ((Number(form.taxable_amount) || 0) <= 0) {
      toast.error("Taxable amount must be greater than zero");
      return;
    }

    setSaving(true);
    try {
      await api.createCreditNote({
        party_id: form.party_id,
        invoice_id: form.invoice_id || undefined,
        note_date: form.note_date,
        reason: form.reason,
        taxable_amount: Number(form.taxable_amount) || 0,
        cgst_amount: Number(form.cgst_amount) || 0,
        sgst_amount: Number(form.sgst_amount) || 0,
        igst_amount: Number(form.igst_amount) || 0,
        grand_total: grandTotal,
        notes: form.notes.trim() || undefined,
      });
      toast.success("Credit Note created successfully");
      router.push("/credit-notes");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create Credit Note");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-in pb-16 max-w-3xl mx-auto">
      <DataPageHeader
        title="New Credit Note"
        description="Issue a GST sales return or price adjustment credit note"
        actions={
          <Link href="/credit-notes" className="btn btn-secondary min-h-11 inline-flex items-center gap-2">
            <ArrowLeft className="size-4" /> Back
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="cn_customer" className="form-label">Customer *</label>
            <select
              id="cn_customer"
              required
              className="input-field min-h-11"
              value={form.party_id}
              onChange={(e) => setForm({ ...form, party_id: e.target.value })}
            >
              <option value="">Select customer…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.legal_name || c.party_name || c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cn_invoice" className="form-label">Original Invoice (Optional)</label>
            <select
              id="cn_invoice"
              className="input-field min-h-11"
              value={form.invoice_id}
              onChange={(e) => setForm({ ...form, invoice_id: e.target.value })}
            >
              <option value="">None / Standalone Adjustment</option>
              {invoices
                .filter((inv) => !form.party_id || (inv.party_id || inv.customer_id) === form.party_id)
                .map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoice_number || inv.voucher_no || String(inv.id).slice(0, 8)}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="cn_date" className="form-label">Note Date</label>
            <input
              id="cn_date"
              type="date"
              className="input-field min-h-11"
              value={form.note_date}
              onChange={(e) => setForm({ ...form, note_date: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cn_reason" className="form-label">Adjustment Reason</label>
            <select
              id="cn_reason"
              className="input-field min-h-11"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            >
              <option value="SALES_RETURN">Sales Return</option>
              <option value="POST_SALE_DISCOUNT">Post-Sale Discount</option>
              <option value="RATE_DIFFERENCE">Rate / Deficiency Adjustment</option>
              <option value="DAMAGED_GOODS">Damaged in Transit</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="cn_taxable" className="form-label">Taxable (₹) *</label>
            <input
              id="cn_taxable"
              type="number"
              min="0"
              step="0.01"
              required
              className="input-field min-h-11 font-mono"
              value={form.taxable_amount}
              onChange={(e) => setForm({ ...form, taxable_amount: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cn_cgst" className="form-label">CGST (₹)</label>
            <input
              id="cn_cgst"
              type="number"
              min="0"
              step="0.01"
              className="input-field min-h-11 font-mono"
              value={form.cgst_amount}
              onChange={(e) => setForm({ ...form, cgst_amount: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cn_sgst" className="form-label">SGST (₹)</label>
            <input
              id="cn_sgst"
              type="number"
              min="0"
              step="0.01"
              className="input-field min-h-11 font-mono"
              value={form.sgst_amount}
              onChange={(e) => setForm({ ...form, sgst_amount: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cn_igst" className="form-label">IGST (₹)</label>
            <input
              id="cn_igst"
              type="number"
              min="0"
              step="0.01"
              className="input-field min-h-11 font-mono"
              value={form.igst_amount}
              onChange={(e) => setForm({ ...form, igst_amount: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cn_notes" className="form-label">Notes</label>
          <textarea
            id="cn_notes"
            rows={3}
            className="input-field min-h-[84px]"
            placeholder="Reason details or GST reference remarks…"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>

        <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm">
            <span className="text-muted-foreground mr-2">Credit Total:</span>
            <span className="font-mono font-bold text-foreground">
              ₹{grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/credit-notes" className="btn btn-secondary min-h-11 inline-flex items-center">
              Cancel
            </Link>
            <button type="submit" disabled={saving} className="btn btn-primary min-h-11 inline-flex items-center gap-2">
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Receipt className="size-4" />}
              <span>{saving ? "Saving…" : "Issue Credit Note"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
