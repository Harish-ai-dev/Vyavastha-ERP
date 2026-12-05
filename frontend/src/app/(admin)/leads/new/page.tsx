"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Users } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/api/client";
import { DataPageHeader } from "@/components/DataPageHeader";

export default function NewLeadPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    company_name: "",
    email: "",
    phone: "",
    source: "WEBSITE",
    status: "NEW",
    notes: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Contact name is required");
      return;
    }

    setSaving(true);
    try {
      await api.post("/crm/leads", {
        name: form.name.trim(),
        company_name: form.company_name.trim() || undefined,
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        source: form.source,
        status: form.status,
        notes: form.notes.trim() || undefined,
      });
      toast.success("CRM lead saved");
      router.push("/leads");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save lead");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-in pb-16 max-w-2xl mx-auto">
      <DataPageHeader
        title="New CRM Lead"
        description="Capture a prospect for sales pipeline qualification"
        actions={
          <Link href="/leads" className="btn btn-secondary min-h-11 inline-flex items-center gap-2">
            <ArrowLeft className="size-4" /> Back
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="lead_name" className="form-label">Contact Name *</label>
            <input
              id="lead_name"
              required
              type="text"
              className="input-field min-h-11"
              placeholder="Aarav Sharma"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="lead_company" className="form-label">Company / Organization</label>
            <input
              id="lead_company"
              type="text"
              className="input-field min-h-11"
              placeholder="Meridian Systems Pvt Ltd"
              value={form.company_name}
              onChange={(e) => setForm({ ...form, company_name: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="lead_email" className="form-label">Work Email</label>
            <input
              id="lead_email"
              type="email"
              className="input-field min-h-11"
              placeholder="procurement@company.in"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="lead_phone" className="form-label">Phone / Mobile</label>
            <input
              id="lead_phone"
              type="tel"
              className="input-field min-h-11"
              placeholder="+91 98765 43210"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="lead_source" className="form-label">Lead Source</label>
            <select
              id="lead_source"
              className="input-field min-h-11"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
            >
              <option value="WEBSITE">Website</option>
              <option value="DIRECT">Direct Inquiry</option>
              <option value="REFERRAL">Partner Referral</option>
              <option value="GEM">GeM Portal / Tender</option>
              <option value="EXHIBITION">Trade Expo</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="lead_status" className="form-label">Pipeline Stage</label>
            <select
              id="lead_status"
              className="input-field min-h-11"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="NEW">New</option>
              <option value="INTERESTED">Interested</option>
              <option value="QUALIFIED">Qualified</option>
              <option value="PROPOSAL">Proposal Sent</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="lead_notes" className="form-label">Requirements / Notes</label>
          <textarea
            id="lead_notes"
            rows={3}
            className="input-field min-h-[84px]"
            placeholder="Scope, budget, or follow-up details…"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
          <Link href="/leads" className="btn btn-secondary min-h-11 inline-flex items-center">
            Cancel
          </Link>
          <button type="submit" disabled={saving} className="btn btn-primary min-h-11 inline-flex items-center gap-2">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4" />}
            <span>{saving ? "Saving…" : "Save Lead"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
