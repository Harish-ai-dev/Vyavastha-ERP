"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Save,
  Building2,
  MapPin,
  Phone,
  CreditCard,
  Truck,
  Check,
  Search,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  FileText,
  Upload,
  Trash2,
  ExternalLink,
  RefreshCw,
  Landmark,
  BadgePercent,
  Layers,
  Paperclip,
  CheckCircle2,
  XCircle,
  Copy,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/api/client";
import { GstinValidator, GstinValidationResult } from "@/lib/gstin-validator";

interface AccountFormProps {
  accountId?: string;
  isEdit?: boolean;
  initialName?: string;
  initialPartyType?: "Customer" | "Supplier" | "Both";
  onSuccess?: (account: any) => void;
  onCancel?: () => void;
}

const INDIAN_STATES = [
  { code: "01", name: "Jammu & Kashmir" },
  { code: "02", name: "Himachal Pradesh" },
  { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh" },
  { code: "05", name: "Uttarakhand" },
  { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" },
  { code: "08", name: "Rajasthan" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" },
  { code: "11", name: "Sikkim" },
  { code: "12", name: "Arunachal Pradesh" },
  { code: "13", name: "Nagaland" },
  { code: "14", name: "Manipur" },
  { code: "15", name: "Mizoram" },
  { code: "16", name: "Tripura" },
  { code: "17", name: "Meghalaya" },
  { code: "18", name: "Assam" },
  { code: "19", name: "West Bengal" },
  { code: "20", name: "Jharkhand" },
  { code: "21", name: "Odisha" },
  { code: "22", name: "Chhattisgarh" },
  { code: "23", name: "Madhya Pradesh" },
  { code: "24", name: "Gujarat" },
  { code: "25", name: "Daman & Diu" },
  { code: "26", name: "Dadra & Nagar Haveli" },
  { code: "27", name: "Maharashtra" },
  { code: "29", name: "Karnataka" },
  { code: "30", name: "Goa" },
  { code: "31", name: "Lakshadweep" },
  { code: "32", name: "Kerala" },
  { code: "33", name: "Tamil Nadu" },
  { code: "34", name: "Puducherry" },
  { code: "35", name: "Andaman & Nicobar" },
  { code: "36", name: "Telangana" },
  { code: "37", name: "Andhra Pradesh" },
  { code: "38", name: "Ladakh" },
];

const GROUPS = [
  "Sundry Debtors (Customers)",
  "Sundry Creditors (Suppliers)",
  "Direct Clients",
  "Wholesale Distributors",
  "Retail Customers",
  "Institutional / Corporate",
  "Branch / Divisions",
  "Sub-contractors",
  "Government Agencies",
];

const REGISTRATION_CATEGORIES = [
  { id: "Registered Dealer", label: "Registered Regular", desc: "Standard 15-digit GSTIN" },
  { id: "Composition Dealer", label: "Composition", desc: "Turnover tax scheme" },
  { id: "Unregistered Dealer", label: "Unregistered", desc: "B2C retail or non-GST" },
  { id: "Government Body", label: "Govt / PSU", desc: "Government / Municipal" },
  { id: "UIN Holder", label: "UIN / SEZ", desc: "Foreign embassy or SEZ" },
];

const ENTITY_CODES: Record<string, string> = {
  C: "Company (Private / Public)",
  P: "Proprietorship / Individual",
  H: "Hindu Undivided Family (HUF)",
  F: "Partnership / LLP",
  A: "Association of Persons (AOP)",
  T: "Trust",
  B: "Body of Individuals (BOI)",
  G: "Government Agency",
  J: "Artificial Juridical Person",
  L: "Local Authority",
};

const PAYMENT_TERMS_LIST = [
  "Immediate / Due on Receipt",
  "Net 7 Days",
  "Net 15 Days",
  "Net 30 Days",
  "Net 45 Days",
  "Net 60 Days",
  "Net 90 Days",
  "50% Advance, 50% on Delivery",
  "100% Advance Payment",
  "Cash on Delivery (COD)",
];

const TDS_SECTIONS = [
  { code: "194C", name: "194C - Contractors (1% - 2%)" },
  { code: "194J", name: "194J - Professional / Tech (2% - 10%)" },
  { code: "194Q", name: "194Q - Goods > ₹50L (0.1%)" },
  { code: "194H", name: "194H - Brokerage / Commission (5%)" },
  { code: "194I", name: "194I - Rent of Land / Building (10%)" },
  { code: "194A", name: "194A - Interest (10%)" },
  { code: "Other", name: "Other Statutory Section" },
];

interface AttachmentFile {
  name: string;
  url: string;
  size?: number;
  uploadedAt?: string;
}

type PartyViewFilter = "all" | "basic" | "address" | "tax_banking" | "commercial";

export function AccountForm({
  accountId,
  isEdit = false,
  initialName,
  initialPartyType,
  onSuccess,
  onCancel,
}: AccountFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [viewFilter, setViewFilter] = useState<PartyViewFilter>("all");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentFile[]>([]);
  const [gstEntityInfo, setGstEntityInfo] = useState<string>("");

  const docInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [form, setForm] = useState({
    party_name: initialName || "",
    party_type: initialPartyType || ("Customer" as "Customer" | "Supplier" | "Both"),
    party_code: "",
    company: "",
    group_name: initialPartyType === "Supplier" ? "Sundry Creditors (Suppliers)" : "Sundry Debtors (Customers)",
    contact_person: "",
    mobile_number: "",
    email_address: "",
    pan_number: "",
    gstin: "",

    address_line1: "",
    address_line2: "",
    address_line3: "",
    address_line4: "",
    city: "",
    state_code: "03",
    state_name: "Punjab",
    country: "India",
    pin_code: "",

    shipping_same_as_billing: true,
    shipping_address_line1: "",
    shipping_address_line2: "",
    shipping_address_line3: "",
    shipping_address_line4: "",
    shipping_city: "",
    shipping_state: "Punjab",
    shipping_pincode: "",
    station: "",
    distance_km: 0,

    type_of_dealer: "Registered Dealer",
    tds_applicable: false,
    tds_section: "194C",
    tax_category: "18% GST",
    aadhaar_no: "",
    tin: "",

    bank_name: "",
    account_holder_name: "",
    bank_ac_no: "",
    ifsc_code: "",
    branch: "",
    upi_id: "",

    payment_terms: "Net 30 Days",
    credit_limit: 0,
    credit_days: 30,
    price_list: "Standard",
    currency: "INR",
    sales_representative: "",
    opening_balance: 0,
    balance_type: "Dr",

    website: "",
    alt_phone: "",
    notes: "",
    is_active: true,
  });

  const [existingClients, setExistingClients] = useState<any[]>([]);

  // Sequential party code generator (e.g. PART-0001, SUPP-0001)
  const computeNextPartyCode = (type = form.party_type, clients = existingClients) => {
    const prefix = type === "Supplier" ? "SUPP" : "PART";
    let maxNum = 0;
    (clients || []).forEach((c: any) => {
      const code = String(c.party_code || c.code || "").trim();
      const match = code.match(new RegExp(`^(?:${prefix}|PART|CUST|SUPP)[-_]?0*(\\d+)$`, "i"));
      if (match) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > maxNum) {
          maxNum = val;
        }
      }
    });
    return `${prefix}-${String(maxNum + 1).padStart(4, "0")}`;
  };

  const syncNextPartyCode = async (type = form.party_type) => {
    try {
      const res = await api.getNextPartyCode(type);
      if (res?.party_code) {
        setForm(prev => ({ ...prev, party_code: res.party_code }));
        return res.party_code;
      }
    } catch {}
    const local = computeNextPartyCode(type, existingClients);
    setForm(prev => ({ ...prev, party_code: local }));
    return local;
  };

  // Fetch client directory and authoritative sequential party code on mount
  useEffect(() => {
    if (!isEdit) {
      api.getClients()
        .then((data: any) => {
          const list = Array.isArray(data) ? data : (data?.items || data?.results || []);
          setExistingClients(list);
        })
        .catch(() => {});
      syncNextPartyCode(form.party_type);
    }
  }, [isEdit]);

  // Load existing party
  useEffect(() => {
    if (isEdit && accountId) {
      setLoading(true);
      api.getCustomer(accountId)
        .then((data: any) => {
          if (data) {
            let loadedAttachments: AttachmentFile[] = [];
            if (data.attachments) {
              try {
                loadedAttachments = typeof data.attachments === "string" 
                  ? JSON.parse(data.attachments) 
                  : data.attachments;
              } catch (e) {
                loadedAttachments = [];
              }
            }

            setForm({
              party_name: data.legal_name || data.name || data.party_name || "",
              party_type:
                data.party_type === "VENDOR"
                  ? "Supplier"
                  : data.party_type === "CUSTOMER"
                  ? "Customer"
                  : data.party_type || "Customer",
              party_code: data.party_code || "",
              company: data.trade_name || data.company || "",
              group_name: data.group_name || "Sundry Debtors (Customers)",
              contact_person: data.contact_person || "",
              mobile_number: data.phone || data.mobile_number || "",
              email_address: data.email || data.email_address || "",
              pan_number: data.pan || data.pan_no || data.pan_number || "",
              gstin: data.gstin || data.gst_no || "",

              address_line1: data.address_line1 || data.address || data.billing_address || "",
              address_line2: data.address_line2 || data.address_2 || "",
              address_line3: data.address_line3 || data.address_3 || "",
              address_line4: data.address_line4 || data.address_4 || "",
              city: data.city || "",
              state_code: data.state_code || "03",
              state_name: data.state || data.state_name || "Punjab",
              country: data.country || "India",
              pin_code: data.pincode || data.pin_code || "",

              shipping_same_as_billing: data.shipping_same_as_billing !== undefined ? Boolean(data.shipping_same_as_billing) : true,
              shipping_address_line1: data.shipping_address_line1 || "",
              shipping_address_line2: data.shipping_address_line2 || "",
              shipping_address_line3: data.shipping_address_line3 || "",
              shipping_address_line4: data.shipping_address_line4 || "",
              shipping_city: data.shipping_city || "",
              shipping_state: data.shipping_state || "Punjab",
              shipping_pincode: data.shipping_pincode || "",
              station: data.station || "",
              distance_km: Number(data.distance_km || 0),

              type_of_dealer: data.type_of_dealer || "Registered Dealer",
              tds_applicable: Boolean(data.tds_applicable),
              tds_section: data.tds_section || "194C",
              tax_category: data.tax_category || "18% GST",
              aadhaar_no: data.aadhaar_no || "",
              tin: data.tin || "",

              bank_name: data.bank_name || "",
              account_holder_name: data.account_holder_name || "",
              bank_ac_no: data.bank_ac_no || "",
              ifsc_code: data.ifsc_code || "",
              branch: data.branch || "",
              upi_id: data.upi_id || "",

              payment_terms: data.payment_terms || "Net 30 Days",
              credit_limit: Number(data.credit_limit || 0),
              credit_days: Number(data.credit_days || 30),
              price_list: data.price_list || "Standard",
              currency: data.currency || "INR",
              sales_representative: data.sales_representative || "",
              opening_balance: Number(data.opening_balance || 0),
              balance_type: data.balance_type || "Dr",

              website: data.website || "",
              alt_phone: data.alt_phone || "",
              notes: data.notes || "",
              is_active: data.is_active !== undefined ? Boolean(data.is_active) : true,
            });

            setAttachments(loadedAttachments);

            if (data.gst_no && data.gst_no.length >= 6) {
              setGstEntityInfo(ENTITY_CODES[data.gst_no[5]] || "");
            }
          }
        })
        .catch(() => toast.error("Failed to load party details"))
        .finally(() => setLoading(false));
    }
  }, [isEdit, accountId]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const finalVal = type === "number" ? (value === "" ? 0 : parseFloat(value)) : value;
    setForm(prev => ({ ...prev, [name]: finalVal }));
  };

  const handleToggle = (key: string) => {
    setForm((prev: any) => ({ ...prev, [key]: !prev[key] }));
  };

  const [gstinCheckResult, setGstinCheckResult] = useState<GstinValidationResult | null>(null);

  const handleGstinChange = (raw: string) => {
    const clean = raw.trim().toUpperCase();
    if (clean.length === 15) {
      const res = GstinValidator.verify(clean);
      setGstinCheckResult(res);
    } else {
      setGstinCheckResult(null);
    }
    setForm((prev) => {
      const next = { ...prev, gstin: clean };
      if (clean.length >= 2) {
        const stateDigits = clean.substring(0, 2);
        const matchState = INDIAN_STATES.find((s) => s.code === stateDigits);
        if (matchState) {
          next.state_code = matchState.code;
          next.state_name = matchState.name;
        }
      }
      if (clean.length >= 12) {
        next.pan_number = clean.substring(2, 12);
      }
      return next;
    });

    if (clean.length >= 6) {
      setGstEntityInfo(ENTITY_CODES[clean[5]] || "");
    } else {
      setGstEntityInfo("");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingDoc(true);
    try {
      const res = await api.uploadPartyDocument(file);
      if (res && res.url) {
        setAttachments(prev => [
          ...prev,
          {
            name: res.name || file.name,
            url: res.url,
            size: res.size || file.size,
            uploadedAt: new Date().toISOString(),
          }
        ]);
        toast.success("Document attached");
      }
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploadingDoc(false);
      if (docInputRef.current) docInputRef.current.value = "";
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const validate = () => {
    if (!form.party_name.trim()) {
      toast.error("Party Name is required");
      return false;
    }
    if (!form.mobile_number.trim()) {
      toast.error("Mobile Number is required");
      return false;
    }
    if (!form.address_line1.trim()) {
      toast.error("Billing Address Line 1 is required");
      return false;
    }
    if (!form.city.trim()) {
      toast.error("City is required");
      return false;
    }
    if (!form.pin_code.trim()) {
      toast.error("PIN Code is required");
      return false;
    }
    if (form.type_of_dealer !== "Unregistered Dealer" && !form.gstin.trim()) {
      toast.error("GSTIN is required for Registered Dealers");
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;

    setSaving(true);
    try {
      const addressLines = [form.address_line1, form.address_line2, form.address_line3, form.address_line4].map(s => s.trim()).filter(Boolean);
      const fullAddress = addressLines.join(", ");
      const shippingLines = [form.shipping_address_line1, form.shipping_address_line2, form.shipping_address_line3, form.shipping_address_line4].map(s => s.trim()).filter(Boolean);
      const fullShippingAddress = shippingLines.join(", ");

      const payload = {
        ...form,
        legal_name: form.party_name.trim(),
        name: form.party_name.trim(),
        trade_name: form.company.trim() || form.party_name.trim(),
        company: form.company.trim() || form.party_name.trim(),
        phone: form.mobile_number.trim(),
        email: form.email_address.trim(),
        address: form.address_line1.trim(),
        address_2: form.address_line2.trim(),
        address_3: form.address_line3.trim(),
        address_4: form.address_line4.trim(),
        billing_address: fullAddress,
        shipping_address: form.shipping_same_as_billing ? fullAddress : fullShippingAddress,
        state: form.state_name.trim(),
        pincode: form.pin_code.trim(),
        pan: form.pan_number.trim(),
        pan_no: form.pan_number.trim(),
        gstin: form.type_of_dealer !== "Unregistered Dealer" ? form.gstin.trim() : "",
        gst_no: form.type_of_dealer !== "Unregistered Dealer" ? form.gstin.trim() : "",
        attachments: JSON.stringify(attachments),
      };

      let result;
      if (isEdit && accountId) {
        result = await api.updateClient(accountId, payload);
        toast.success("Party Master updated successfully");
      } else {
        result = await api.createClient(payload);
        toast.success("Party Master created successfully");
      }

      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("vyavastha-parties-changed", {
            detail: { entity: "party", action: isEdit ? "update" : "create", party: result },
          })
        );
        window.dispatchEvent(
          new CustomEvent("vyavastha-catalog-changed", {
            detail: { entity: "party", action: isEdit ? "update" : "create", item: result },
          })
        );
      }

      if (onSuccess) {
        onSuccess(result);
      } else {
        router.push("/accounts");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to save Party record");
    } finally {
      setSaving(false);
    }
  };

  // Keyboard shortcut Cmd/Ctrl+S
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [form, attachments]);

  const copyCodeToClipboard = () => {
    if (form.party_code) {
      navigator.clipboard.writeText(form.party_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1500);
      toast.success("Party code copied");
    }
  };

  const inputClass = "w-full bg-white/[0.06] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-white text-sm focus:outline-none focus:border-[#4F8EF7] placeholder:text-white/25 transition-all";
  const labelClass = "text-xs font-semibold text-white/70 mb-1.5 block";
  const sectionHeaderClass = "flex items-center justify-between border-b border-white/[0.08] pb-3 mb-5";

  if (loading) {
    return (
      <div className="w-full h-96 flex flex-col justify-center items-center">
        <RefreshCw className="w-8 h-8 text-[#4F8EF7] animate-spin mb-3" />
        <p className="text-white/50 text-xs font-medium">Loading Party Master details...</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 font-sans">
      
      {/* ── Top Header ──────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => onCancel ? onCancel() : router.push("/accounts")}
            className="w-10 h-10 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center text-white/70 hover:text-white transition-colors cursor-pointer shrink-0"
            title="Return to Directory"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#4F8EF7]">
                ERP Master • Accounts
              </span>
              <span className="text-white/20">•</span>
              <span className="text-xs text-white/50 font-mono">
                {form.party_code || "CODE-PENDING"}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <span>{form.party_name ? form.party_name : isEdit ? "Edit Party Master" : "New Party Master"}</span>
              <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${
                form.party_type === "Customer" ? "bg-blue-500/10 border-blue-500/30 text-blue-400" :
                form.party_type === "Supplier" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" :
                "bg-purple-500/10 border-purple-500/30 text-purple-400"
              }`}>
                {form.party_type}
              </span>
            </h1>
          </div>
        </div>

        {/* Status & Actions */}
        <div className="flex items-center gap-3 self-end sm:self-auto">
          <FormRatingBadge context="account" />
          <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-1.5">
            <span className="text-xs font-medium text-white/50">Status:</span>
            <button
              type="button"
              onClick={() => handleToggle("is_active")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                form.is_active
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-red-500/20 text-red-300 border border-red-500/40"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${form.is_active ? "bg-emerald-400" : "bg-red-400"}`} />
              {form.is_active ? "Active" : "Inactive"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onCancel ? onCancel() : router.push("/accounts")}
            className="px-4 py-2 rounded-xl border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] text-white/80 hover:text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 bg-[#4F8EF7] hover:bg-[#3B7BE5] active:scale-[0.98] text-white font-bold rounded-xl text-xs sm:text-sm cursor-pointer flex items-center gap-2 shadow-lg shadow-[#4F8EF7]/20 transition-all disabled:opacity-50"
          >
            <Save size={16} />
            <span>{saving ? "Saving..." : "Save Party"}</span>
            <span className="hidden md:inline-block text-[10px] opacity-60 bg-black/20 px-1.5 py-0.5 rounded ml-1">⌘S</span>
          </button>
        </div>
      </div>

      {/* ── Segmented View Filter ────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/[0.08] p-1 rounded-xl">
          {[
            { id: "all", label: "All Profile Sections (Continuous Canvas)" },
            { id: "basic", label: "1. Basic & Contacts" },
            { id: "address", label: "2. Addresses & Logistics" },
            { id: "tax_banking", label: "3. Tax, GST & Banking" },
            { id: "commercial", label: "4. Commercials & Documents" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewFilter(tab.id as PartyViewFilter)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                viewFilter === tab.id
                  ? "bg-[#4F8EF7] text-white shadow-sm"
                  : "text-white/60 hover:text-white hover:bg-white/[0.04]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-white/40 flex items-center gap-2">
          <span>Indian Statutory GSTIN & PAN Auto-Resolution Engine</span>
        </div>
      </div>

      {/* ── 2-Column Responsive Pro Layout ─────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* ── Left Column: Live Inspector (4 cols) ────────────────────── */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
          
          {/* Identity Card */}
          <div className="bg-[#15151F] border border-[#242436] rounded-2xl p-5 shadow-[0_4px_24px_rgba(0,0,0,0.35)] space-y-4">
            
            {/* Party Avatar / Code */}
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#4F8EF7]/25 via-[#4F8EF7]/10 to-[#4F8EF7]/5 border border-[#4F8EF7]/30 flex items-center justify-center text-[#4F8EF7] font-bold text-2xl shadow-[0_0_20px_rgba(79,142,247,0.15)] shrink-0">
                {form.party_name ? form.party_name.charAt(0).toUpperCase() : "P"}
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-bold text-[#EEEEF0] text-base block truncate tracking-tight">
                  {form.party_name || "New Trading Party"}
                </span>
                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#4F8EF7]/10 text-[#4F8EF7] border border-[#4F8EF7]/20 truncate">
                    {form.group_name || (form.party_type === "Supplier" ? "Sundry Creditors (Suppliers)" : "Sundry Debtors (Customers)")}
                  </span>
                  {form.company && (
                    <span className="text-xs text-[#7B7B8E] truncate">
                      {form.company}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Code and Copy */}
            <div className="flex items-center justify-between bg-[#1A1A28] border border-white/[0.06] px-3.5 py-2.5 rounded-xl">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#7B7B8E] block tracking-wider">Party Code</span>
                <span className="font-mono text-sm font-bold text-[#EEEEF0] tracking-wide">{form.party_code || "CODE-PENDING"}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={copyCodeToClipboard}
                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white/60 hover:text-white transition-colors cursor-pointer"
                  title="Copy Party Code"
                >
                  {copiedCode ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = computeNextPartyCode(form.party_type, existingClients);
                    setForm(prev => ({ ...prev, party_code: next }));
                    toast.success(`Generated sequential code: ${next}`);
                  }}
                  className="p-1.5 rounded-lg bg-[#4F8EF7]/10 hover:bg-[#4F8EF7]/20 text-[#4F8EF7] transition-colors cursor-pointer"
                  title="Generate Sequential Code"
                >
                  <Sparkles size={14} />
                </button>
              </div>
            </div>

            {/* Live Financial & Compliance Metrics */}
            <div className="border-t border-white/[0.08] pt-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#7B7B8E] font-medium">Dealer Status:</span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-white/[0.06] text-[#EEEEF0] border border-white/[0.08]">{form.type_of_dealer}</span>
              </div>

              {form.gstin && (
                <div className="bg-[#1A1A28] border border-white/[0.06] p-3 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#7B7B8E]">GSTIN:</span>
                    <span className="font-mono font-bold text-[#4F8EF7]">{form.gstin}</span>
                  </div>
                  {gstEntityInfo && (
                    <span className="text-[10px] text-[#7B7B8E] block">Entity: {gstEntityInfo}</span>
                  )}
                  {form.pan_number && (
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/[0.04]">
                      <span className="text-[#7B7B8E]">PAN Number:</span>
                      <span className="font-mono text-[#EEEEF0]/80">{form.pan_number}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between text-xs">
                <span className="text-[#7B7B8E] font-medium">Payment Terms:</span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#4F8EF7]/10 text-[#4F8EF7] border border-[#4F8EF7]/20">{form.payment_terms || "Not Set"}</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1 text-[11px]">
                <div className="bg-[#1A1A28] border border-white/[0.06] p-3 rounded-xl flex flex-col justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#7B7B8E] block">Credit Limit</span>
                  <span className="font-mono text-sm font-bold text-[#EEEEF0] mt-1 block truncate">
                    {form.credit_limit > 0 ? `₹${Number(form.credit_limit).toLocaleString('en-IN')}` : "Unlimited"}
                  </span>
                </div>
                <div className="bg-[#1A1A28] border border-white/[0.06] p-3 rounded-xl flex flex-col justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#7B7B8E] block">Opening Balance</span>
                  <span className="font-mono text-sm font-bold text-[#EEEEF0] mt-1 block truncate">
                    ₹{Number(form.opening_balance || 0).toLocaleString('en-IN')} <span className="text-xs text-[#7B7B8E] font-sans font-normal">{form.balance_type}</span>
                  </span>
                </div>
              </div>
            </div>

          </div>

          {/* Quick Compliance Checklist */}
          {(() => {
            const kycItems = [
              { label: "Party Name & Mobile", complete: Boolean(form.party_name?.trim() && form.mobile_number?.trim()) },
              { label: "Billing Address & PIN", complete: Boolean(form.address_line1?.trim() && form.city?.trim() && form.pin_code?.trim()) },
              { label: "GSTIN Compliance", complete: Boolean(form.type_of_dealer === "Unregistered Dealer" || form.gstin?.trim()) },
              { label: "Commercial Terms Set", complete: Boolean(form.payment_terms?.trim()) },
            ];
            const completedCount = kycItems.filter(i => i.complete).length;
            const kycPercent = Math.round((completedCount / kycItems.length) * 100);

            return (
              <div className="bg-[#15151F] border border-[#242436] rounded-2xl p-4 shadow-[0_4px_24px_rgba(0,0,0,0.35)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#7B7B8E]">
                    Statutory KYC Verification
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    completedCount === kycItems.length
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : "bg-[#4F8EF7]/15 text-[#4F8EF7] border-[#4F8EF7]/30"
                  }`}>
                    {completedCount} of {kycItems.length} Done
                  </span>
                </div>

                <div className="w-full h-1.5 bg-[#1A1A28] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#4F8EF7] to-emerald-400 rounded-full transition-all duration-300"
                    style={{ width: `${kycPercent}%` }}
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  {kycItems.map((item, i) => (
                    <div
                      key={i}
                      className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                        item.complete
                          ? "bg-emerald-500/[0.04] border-emerald-500/20 text-[#EEEEF0]"
                          : "bg-[#1A1A28] border-white/[0.04] text-[#7B7B8E]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.complete ? (
                          <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle size={15} className="text-amber-400/80 shrink-0" />
                        )}
                        <span className={`text-xs truncate ${item.complete ? "font-medium text-[#EEEEF0]" : "text-[#7B7B8E]"}`}>
                          {item.label}
                        </span>
                      </div>

                      {item.complete ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 shrink-0">
                          Complete
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
                          Required
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

        </div>

        {/* ── Right Column: Master Canvas (8 cols) ────────────────────── */}
        <div className="lg:col-span-8 space-y-6">

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 1: BASIC INFORMATION & CONTACTS
             ═══════════════════════════════════════════════════════════════ */}
          {(viewFilter === "all" || viewFilter === "basic") && (
            <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-6 shadow-sm space-y-5">
              <div className={sectionHeaderClass}>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-tight uppercase">1. Basic Information & Key Contacts</h2>
                  <p className="text-xs text-white/50 mt-0.5">Primary business name, trading role, and contact person credentials</p>
                </div>
                <span className="text-[10px] font-mono text-[#4F8EF7] bg-[#4F8EF7]/10 px-2.5 py-1 rounded-lg border border-[#4F8EF7]/20">
                  Mandatory
                </span>
              </div>

              {/* Party Type 3-Card Selector */}
              <div>
                <label className={labelClass}>Party Type <span className="text-[#4F8EF7]">*</span></label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: "Customer", label: "Customer (Debtor)", desc: "Purchaser of products & services" },
                    { id: "Supplier", label: "Supplier (Creditor)", desc: "Vendor of goods & raw materials" },
                    { id: "Both", label: "Dual Role (Both)", desc: "Both buys and sells with our firm" },
                  ].map((type) => {
                    const isSelected = form.party_type === type.id;
                    return (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => {
                          const newType = type.id as any;
                          setForm(prev => {
                            const isAutoCode = !prev.party_code ||
                              prev.party_code.startsWith("CUST-") ||
                              prev.party_code.startsWith("SUPP-") ||
                              prev.party_code.startsWith("PART-");
                            const nextCode = isAutoCode ? computeNextPartyCode(newType, existingClients) : prev.party_code;
                            return {
                              ...prev,
                              party_type: newType,
                              group_name: newType === "Supplier" ? "Sundry Creditors (Suppliers)" : "Sundry Debtors (Customers)",
                              party_code: nextCode,
                            };
                          });
                          syncNextPartyCode(newType);
                        }}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#4F8EF7]/15 border-[#4F8EF7] text-white shadow-sm"
                            : "bg-white/[0.02] border-white/[0.06] text-white/70 hover:bg-white/[0.05] hover:text-white"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold">{type.label}</span>
                          {isSelected && <CheckCircle2 size={14} className="text-[#4F8EF7]" />}
                        </div>
                        <p className="text-[10px] text-white/40 mt-0.5 leading-snug">{type.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Party Code Field (Explicit, Sequential & Editable) */}
              <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <label className={labelClass}>Party Code / Account ID <span className="text-[#4F8EF7]">*</span></label>
                    <span className="text-[10px] font-mono text-[#4F8EF7] bg-[#4F8EF7]/10 px-2 py-0.5 rounded border border-[#4F8EF7]/20">
                      Sequential Auto-Series
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = await syncNextPartyCode(form.party_type);
                      toast.success(`Assigned sequential series code: ${next}`);
                    }}
                    className="flex items-center gap-1.5 text-xs text-[#4F8EF7] hover:text-[#3B7BE5] font-semibold cursor-pointer transition-colors"
                  >
                    <Sparkles size={13} />
                    <span>Auto-Assign Next</span>
                  </button>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      name="party_code"
                      value={form.party_code}
                      onChange={handleInputChange}
                      placeholder="e.g. PART-0001"
                      className={`${inputClass} font-mono font-semibold tracking-wider text-[#4F8EF7]`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={copyCodeToClipboard}
                    className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-white/70 hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 text-xs"
                    title="Copy code"
                  >
                    {copiedCode ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    <span className="hidden sm:inline">{copiedCode ? "Copied" : "Copy"}</span>
                  </button>
                </div>
                <p className="text-[11px] text-white/40 mt-1.5">
                  Standard enterprise series starting at <span className="font-mono text-white/60">PART-0001</span>. Non-random, sequential, and safe across all documents.
                </p>
              </div>

              {/* Party Name & Company */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Party Name / Legal Entity <span className="text-[#4F8EF7]">*</span></label>
                  <input
                    type="text"
                    name="party_name"
                    value={form.party_name}
                    onChange={handleInputChange}
                    placeholder="e.g. Vyavastha Client Pvt Ltd"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Trade Name / Brand (Optional)</label>
                  <input
                    type="text"
                    name="company"
                    value={form.company}
                    onChange={handleInputChange}
                    placeholder="e.g. Vyavastha Enterprise"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Group & Contact Person */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Accounting Group <span className="text-[#4F8EF7]">*</span></label>
                  <select
                    name="group_name"
                    value={form.group_name}
                    onChange={handleInputChange}
                    className={inputClass}
                  >
                    {GROUPS.map(g => <option key={g} value={g} className="bg-[#111625] text-white">{g}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Key Contact Person</label>
                  <input
                    type="text"
                    name="contact_person"
                    value={form.contact_person}
                    onChange={handleInputChange}
                    placeholder="e.g. Rajesh Kumar (Manager)"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Mobile, Email & Alternate Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Mobile Number <span className="text-[#4F8EF7]">*</span></label>
                  <input
                    type="text"
                    name="mobile_number"
                    value={form.mobile_number}
                    onChange={handleInputChange}
                    placeholder="10-digit mobile"
                    maxLength={15}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Email Address</label>
                  <input
                    type="email"
                    name="email_address"
                    value={form.email_address}
                    onChange={handleInputChange}
                    placeholder="billing@party.com"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Alternate Contact / Phone</label>
                  <input
                    type="text"
                    name="alt_phone"
                    value={form.alt_phone}
                    onChange={handleInputChange}
                    placeholder="Landline or second contact"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 2: ADDRESSES & LOGISTICS
             ═══════════════════════════════════════════════════════════════ */}
          {(viewFilter === "all" || viewFilter === "address") && (
            <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-6 shadow-sm space-y-5">
              <div className={sectionHeaderClass}>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-tight uppercase">2. Address & Shipping Logistics</h2>
                  <p className="text-xs text-white/50 mt-0.5">Statutory billing location and shipping destination with e-Way bill parameters</p>
                </div>
              </div>

              {/* Billing Address */}
              <div className="space-y-4">
                <span className="text-xs font-bold text-white block">Billing Address (Principal Place of Business)</span>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Address Line 1 <span className="text-[#4F8EF7]">*</span></label>
                    <input
                      type="text"
                      name="address_line1"
                      value={form.address_line1}
                      onChange={handleInputChange}
                      placeholder="Flat / Shop / Premises / Building No."
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Address Line 2</label>
                    <input
                      type="text"
                      name="address_line2"
                      value={form.address_line2}
                      onChange={handleInputChange}
                      placeholder="Street / Road / Industrial Area"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Address Line 3</label>
                    <input
                      type="text"
                      name="address_line3"
                      value={form.address_line3}
                      onChange={handleInputChange}
                      placeholder="Landmark / Sector / Phase / Plot"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Address Line 4</label>
                    <input
                      type="text"
                      name="address_line4"
                      value={form.address_line4}
                      onChange={handleInputChange}
                      placeholder="Locality / Area / Tehsil / Ward"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label className={labelClass}>City <span className="text-[#4F8EF7]">*</span></label>
                    <input
                      type="text"
                      name="city"
                      value={form.city}
                      onChange={handleInputChange}
                      placeholder="e.g. Ludhiana"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>State <span className="text-[#4F8EF7]">*</span></label>
                    <select
                      value={form.state_code}
                      onChange={(e) => {
                        const code = e.target.value;
                        const match = INDIAN_STATES.find(s => s.code === code);
                        setForm(prev => ({
                          ...prev,
                          state_code: code,
                          state_name: match ? match.name : prev.state_name
                        }));
                      }}
                      className={inputClass}
                    >
                      {INDIAN_STATES.map(s => (
                        <option key={s.code} value={s.code} className="bg-[#111625] text-white">
                          {s.code} - {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>PIN Code <span className="text-[#4F8EF7]">*</span></label>
                    <input
                      type="text"
                      name="pin_code"
                      value={form.pin_code}
                      onChange={handleInputChange}
                      placeholder="6 digits"
                      maxLength={6}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Country</label>
                    <input
                      type="text"
                      name="country"
                      value={form.country}
                      onChange={handleInputChange}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {/* Shipping Address Toggle */}
              <div className="border-t border-white/[0.08] pt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-white block">Shipping / Delivery Destination</span>
                    <span className="text-[11px] text-white/40">Used for delivery challans, dispatches and e-Way bills</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-white/50">Same as Billing:</span>
                    <button
                      type="button"
                      onClick={() => handleToggle("shipping_same_as_billing")}
                      className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                        form.shipping_same_as_billing ? "bg-[#4F8EF7]" : "bg-white/[0.15]"
                      }`}
                    >
                      <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${form.shipping_same_as_billing ? "translate-x-4" : "translate-x-0"}`} />
                    </button>
                  </div>
                </div>

                {!form.shipping_same_as_billing && (
                  <div className="space-y-4 animate-in fade-in duration-150">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={labelClass}>Shipping Address Line 1</label>
                        <input
                          type="text"
                          name="shipping_address_line1"
                          value={form.shipping_address_line1}
                          onChange={handleInputChange}
                          placeholder="Premises / Building / Flat No."
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Shipping Address Line 2</label>
                        <input
                          type="text"
                          name="shipping_address_line2"
                          value={form.shipping_address_line2}
                          onChange={handleInputChange}
                          placeholder="Street / Road / Industrial Area"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={labelClass}>Shipping Address Line 3</label>
                        <input
                          type="text"
                          name="shipping_address_line3"
                          value={form.shipping_address_line3}
                          onChange={handleInputChange}
                          placeholder="Landmark / Sector / Phase"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Shipping Address Line 4</label>
                        <input
                          type="text"
                          name="shipping_address_line4"
                          value={form.shipping_address_line4}
                          onChange={handleInputChange}
                          placeholder="Locality / Area / Tehsil"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      <div>
                        <label className={labelClass}>Shipping City</label>
                        <input
                          type="text"
                          name="shipping_city"
                          value={form.shipping_city}
                          onChange={handleInputChange}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Shipping State</label>
                        <input
                          type="text"
                          name="shipping_state"
                          value={form.shipping_state}
                          onChange={handleInputChange}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Shipping PIN</label>
                        <input
                          type="text"
                          name="shipping_pincode"
                          value={form.shipping_pincode}
                          onChange={handleInputChange}
                          className={`${inputClass} font-mono`}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Distance (KM for e-Way)</label>
                        <input
                          type="number"
                          name="distance_km"
                          value={form.distance_km}
                          onChange={handleInputChange}
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 3: TAX, GST & BANKING COMPLIANCE
             ═══════════════════════════════════════════════════════════════ */}
          {(viewFilter === "all" || viewFilter === "tax_banking") && (
            <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-6 shadow-sm space-y-5">
              <div className={sectionHeaderClass}>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-tight uppercase">3. Tax, GST & Banking Details</h2>
                  <p className="text-xs text-white/50 mt-0.5">GSTIN verification, PAN mapping, TDS withholding, and bank remittance</p>
                </div>
              </div>

              {/* Dealer Category Cards */}
              <div>
                <label className={labelClass}>GST Registration Category <span className="text-[#4F8EF7]">*</span></label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {REGISTRATION_CATEGORIES.map((cat) => {
                    const isSelected = form.type_of_dealer === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setForm(prev => ({ ...prev, type_of_dealer: cat.id }))}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#4F8EF7]/15 border-[#4F8EF7] text-white shadow-sm"
                            : "bg-white/[0.02] border-white/[0.06] text-white/70 hover:bg-white/[0.05] hover:text-white"
                        }`}
                      >
                        <span className="text-xs font-bold block">{cat.label}</span>
                        <span className="text-[9px] text-white/40 block mt-0.5">{cat.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* GSTIN, PAN, TDS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>
                    GSTIN {form.type_of_dealer !== "Unregistered Dealer" && <span className="text-[#4F8EF7]">*</span>}
                  </label>
                  <input
                    type="text"
                    value={form.gstin}
                    onChange={(e) => handleGstinChange(e.target.value)}
                    placeholder="15-character GSTIN"
                    maxLength={15}
                    className={`${inputClass} font-mono uppercase`}
                  />
                  {gstEntityInfo && (
                    <span className="text-[10px] text-emerald-400 mt-1 block font-medium">
                      ✓ {gstEntityInfo}
                    </span>
                  )}
                  {gstinCheckResult && (
                    <span className={`text-[10px] mt-1 block font-mono font-semibold ${
                      gstinCheckResult.isValid ? "text-emerald-400" : "text-rose-400"
                    }`}>
                      {gstinCheckResult.isValid 
                        ? `✓ Statutory Modulo 36 Verified (Check Digit: ${gstinCheckResult.actualCheckDigit})`
                        : `✕ Invalid GSTIN Checksum: Expected '${gstinCheckResult.expectedCheckDigit}', got '${gstinCheckResult.actualCheckDigit}'`
                      }
                    </span>
                  )}
                </div>

                <div>
                  <label className={labelClass}>PAN Number</label>
                  <input
                    type="text"
                    name="pan_number"
                    value={form.pan_number}
                    onChange={(e) => setForm(prev => ({ ...prev, pan_number: e.target.value.toUpperCase() }))}
                    placeholder="10-digit PAN"
                    maxLength={10}
                    className={`${inputClass} font-mono uppercase`}
                  />
                </div>

                <div>
                  <label className={labelClass}>TDS Withholding Applicable</label>
                  <div className="flex items-center gap-3 bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 rounded-xl">
                    <button
                      type="button"
                      onClick={() => handleToggle("tds_applicable")}
                      className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                        form.tds_applicable ? "bg-[#4F8EF7]" : "bg-white/[0.15]"
                      }`}
                    >
                      <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${form.tds_applicable ? "translate-x-4" : "translate-x-0"}`} />
                    </button>
                    <span className="text-xs text-white/80">{form.tds_applicable ? "Yes, Deduct TDS" : "No TDS"}</span>
                  </div>
                </div>
              </div>

              {form.tds_applicable && (
                <div>
                  <label className={labelClass}>TDS Section</label>
                  <select
                    name="tds_section"
                    value={form.tds_section}
                    onChange={handleInputChange}
                    className={inputClass}
                  >
                    {TDS_SECTIONS.map(s => <option key={s.code} value={s.code} className="bg-[#111625]">{s.name}</option>)}
                  </select>
                </div>
              )}

              {/* Banking Details */}
              <div className="border-t border-white/[0.08] pt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 block mb-3">
                  Bank Settlement & Remittance Details
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className={labelClass}>Bank Name</label>
                    <input
                      type="text"
                      name="bank_name"
                      value={form.bank_name}
                      onChange={handleInputChange}
                      placeholder="e.g. HDFC Bank Ltd"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Account Holder Name</label>
                    <input
                      type="text"
                      name="account_holder_name"
                      value={form.account_holder_name}
                      onChange={handleInputChange}
                      placeholder="As per bank passbook"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Bank Account Number</label>
                    <input
                      type="text"
                      name="bank_ac_no"
                      value={form.bank_ac_no}
                      onChange={handleInputChange}
                      placeholder="Account number"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                  <div>
                    <label className={labelClass}>IFSC Code</label>
                    <input
                      type="text"
                      name="ifsc_code"
                      value={form.ifsc_code}
                      onChange={(e) => setForm(prev => ({ ...prev, ifsc_code: e.target.value.toUpperCase() }))}
                      placeholder="e.g. HDFC0001234"
                      maxLength={11}
                      className={`${inputClass} font-mono uppercase`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Branch Name</label>
                    <input
                      type="text"
                      name="branch"
                      value={form.branch}
                      onChange={handleInputChange}
                      placeholder="e.g. Civil Lines"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>UPI ID / VPA</label>
                    <input
                      type="text"
                      name="upi_id"
                      value={form.upi_id}
                      onChange={handleInputChange}
                      placeholder="party@okhdfcbank"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 4: COMMERCIALS & DOCUMENTS
             ═══════════════════════════════════════════════════════════════ */}
          {(viewFilter === "all" || viewFilter === "commercial") && (
            <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-6 shadow-sm space-y-5">
              <div className={sectionHeaderClass}>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-tight uppercase">4. Commercial Terms, Balances & Documents</h2>
                  <p className="text-xs text-white/50 mt-0.5">Credit limits, payment cycles, opening balance, and KYC attachments</p>
                </div>
              </div>

              {/* Commercial Terms Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className={labelClass}>Payment Terms <span className="text-[#4F8EF7]">*</span></label>
                  <select
                    name="payment_terms"
                    value={form.payment_terms}
                    onChange={handleInputChange}
                    className={inputClass}
                  >
                    {PAYMENT_TERMS_LIST.map(t => <option key={t} value={t} className="bg-[#111625]">{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Credit Limit (₹)</label>
                  <input
                    type="number"
                    name="credit_limit"
                    value={form.credit_limit}
                    onChange={handleInputChange}
                    placeholder="0 = unlimited"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Credit Days</label>
                  <input
                    type="number"
                    name="credit_days"
                    value={form.credit_days}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Price List Tier</label>
                  <select
                    name="price_list"
                    value={form.price_list}
                    onChange={handleInputChange}
                    className={inputClass}
                  >
                    <option value="Standard" className="bg-[#111625]">Standard Price List</option>
                    <option value="Wholesale" className="bg-[#111625]">Wholesale / B2B</option>
                    <option value="Retail" className="bg-[#111625]">Retail / B2C</option>
                    <option value="Dealer" className="bg-[#111625]">Authorized Dealer</option>
                  </select>
                </div>
              </div>

              {/* Opening Balance */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Opening Balance (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="opening_balance"
                    value={form.opening_balance}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Balance Type</label>
                  <select
                    name="balance_type"
                    value={form.balance_type}
                    onChange={handleInputChange}
                    className={inputClass}
                  >
                    <option value="Dr" className="bg-[#111625]">Debit (Dr) - Party Owes Us</option>
                    <option value="Cr" className="bg-[#111625]">Credit (Cr) - We Owe Party</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Sales / Purchase Rep</label>
                  <input
                    type="text"
                    name="sales_representative"
                    value={form.sales_representative}
                    onChange={handleInputChange}
                    placeholder="Account manager"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Attachments & Notes */}
              <div className="border-t border-white/[0.08] pt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 block">
                    KYC & Business Documents
                  </span>
                  <button
                    type="button"
                    onClick={() => docInputRef.current?.click()}
                    disabled={uploadingDoc}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#4F8EF7]/10 hover:bg-[#4F8EF7]/20 border border-[#4F8EF7]/30 text-[#4F8EF7] text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Upload size={13} />
                    <span>{uploadingDoc ? "Attaching..." : "Attach Document"}</span>
                  </button>
                  <input
                    type="file"
                    ref={docInputRef}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>

                {attachments.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {attachments.map((file, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText size={15} className="text-[#4F8EF7] shrink-0" />
                          <span className="text-xs text-white truncate">{file.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1 text-white/50 hover:text-white"
                          >
                            <ExternalLink size={13} />
                          </a>
                          <button
                            type="button"
                            onClick={() => removeAttachment(idx)}
                            className="p-1 text-red-400/60 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className={labelClass}>Website URL</label>
                    <input
                      type="url"
                      name="website"
                      value={form.website}
                      onChange={handleInputChange}
                      placeholder="https://company.com"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Internal Notes / Credit Remarks</label>
                    <input
                      type="text"
                      name="notes"
                      value={form.notes}
                      onChange={handleInputChange}
                      placeholder="Confidential remarks, payment history notes..."
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
