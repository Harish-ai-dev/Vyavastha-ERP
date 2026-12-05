"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Receipt } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/api/client";
import { DataPageHeader } from "@/components/DataPageHeader";

interface VendorOption {
  id: string;
  legal_name?: string;
  party_name?: string;
  name?: string;
}

interface PurchaseBillOption {
  id: string;
  party_id?: string;
  vendor_id?: string;
  bill_number?: string;
  voucher_no?: string;
}

export default function NewDebitNotePage() {
  const router = useRouter();
  const [vendors, setVendors] = useState<VendorOption[]>([]);
  const [bills, setBills] = useState<PurchaseBillOption[]>([]);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    party_id: "",
    bill_id: "",
    note_date: new Date().toISOString().split("T")[0],
    reason: "PURCHASE_RETURN",
    taxable_amount: "0",
    cgst_amount: "0",
    sgst_amount: "0",
    igst_amount: "0",
    notes: "",
  });

  useEffect(() => {
    Promise.all([
      api.getVendors(500).catch(() => []),
      api.getPurchaseInvoices().catch(() => []),
    ]).then(([vens, pBills]) => {
      setVendors(Array.isArray(vens) ? vens : []);
      setBills(Array.isArray(pBills) ? pBills : []);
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
      toast.error("Please select a supplier");
      return;
    }
    if ((Number(form.taxable_amount) || 0) <= 0) {
      toast.error("Taxable amount must be greater than zero");
      return;
    }

    setSaving(true);
    try {
      await api.createDebitNote({
        party_id: form.party_id,
        bill_id: form.bill_id || undefined,
        note_date: form.note_date,
        reason: form.reason,
        taxable_amount: Number(form.taxable_amount) || 0,
        cgst_amount: Number(form.cgst_amount) || 0,
        sgst_amount: Number(form.sgst_amount) || 0,
        igst_amount: Number(form.igst_amount) || 0,
        grand_total: grandTotal,
        notes: form.notes.trim() || undefined,
      });
      toast.success("Debit Note created successfully");
      router.push("/debit-notes");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create Debit Note");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-in pb-16 max-w-3xl mx-auto">
      <DataPageHeader
        title="New Debit Note"
        description="Record a supplier return or purchase ledger adjustment"
        actions={
          <Link href="/debit-notes" className="btn btn-secondary min-h-11 inline-flex items-center gap-2">
            <ArrowLeft className="size-4" /> Back
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="dn_vendor" className="form-label">Supplier / Vendor *</label>
            <select
              id="dn_vendor"
              required
              className="input-field min-h-11"
              value={form.party_id}
              onChange={(e) => setForm({ ...form, party_id: e.target.value })}
            >
              <option value="">Select supplier…</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.legal_name || v.party_name || v.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dn_bill" className="form-label">Original Purchase Bill (Optional)</label>
            <select
              id="dn_bill"
              className="input-field min-h-11"
              value={form.bill_id}
              onChange={(e) => setForm({ ...form, bill_id: e.target.value })}
            >
              <option value="">None / Standalone Claim</option>
              {bills
                .filter((b) => !form.party_id || (b.party_id || b.vendor_id) === form.party_id)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bill_number || b.voucher_no || String(b.id).slice(0, 8)}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="dn_date" className="form-label">Note Date</label>
            <input
              id="dn_date"
              type="date"
              className="input-field min-h-11"
              value={form.note_date}
              onChange={(e) => setForm({ ...form, note_date: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dn_reason" className="form-label">Reason</label>
            <select
              id="dn_reason"
              className="input-field min-h-11"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            >
              <option value="PURCHASE_RETURN">Purchase Return</option>
              <option value="SHORT_SUPPLY">Short Supply / Rejection</option>
              <option value="RATE_OVERCHARGE">Vendor Rate Overcharge</option>
              <option value="WARRANTY_CLAIM">Quality / Warranty Claim</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="dn_taxable" className="form-label">Taxable (₹) *</label>
            <input
              id="dn_taxable"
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
            <label htmlFor="dn_cgst" className="form-label">CGST (₹)</label>
            <input
              id="dn_cgst"
              type="number"
              min="0"
              step="0.01"
              className="input-field min-h-11 font-mono"
              value={form.cgst_amount}
              onChange={(e) => setForm({ ...form, cgst_amount: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="dn_sgst" className="form-label">SGST (₹)</label>
            <input
              id="dn_sgst"
              type="number"
              min="0"
              step="0.01"
              className="input-field min-h-11 font-mono"
              value={form.sgst_amount}
              onChange={(e) => setForm({ ...form, sgst_amount: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="dn_igst" className="form-label">IGST (₹)</label>
            <input
              id="dn_igst"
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
          <label htmlFor="dn_notes" className="form-label">Notes</label>
          <textarea
            id="dn_notes"
            rows={3}
            className="input-field min-h-[84px]"
            placeholder="Dispatch return notes or claim remarks…"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>

        <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm">
            <span className="text-muted-foreground mr-2">Debit Total:</span>
            <span className="font-mono font-bold text-foreground">
              ₹{grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/debit-notes" className="btn btn-secondary min-h-11 inline-flex items-center">
              Cancel
            </Link>
            <button type="submit" disabled={saving} className="btn btn-primary min-h-11 inline-flex items-center gap-2">
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Receipt className="size-4" />}
              <span>{saving ? "Saving…" : "Issue Debit Note"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
