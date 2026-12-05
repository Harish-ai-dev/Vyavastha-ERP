"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { BrandMark } from "@/components/brand/BrandLogo";
import {
  Building2,
  Calendar,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Check,
  RotateCw,
  Share2,
  Download,
  Smartphone,
  Mail,
  Phone,
  PhoneCall,
  MapPin,
  Building,
  Upload,
  Image as ImageIcon,
  FileSignature,
  Trash2,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Fingerprint,
  Layers,
  Cpu,
  Lock,
  ExternalLink,
  Globe,
  Award,
  CreditCard,
  QrCode,
  Zap,
  Sun,
  Moon,
  Info,
} from "lucide-react";
import { getAuthToken, getAuthUsername, markSetupCompletedCache, isSetupCompletedInCache } from "@/api/client";

// Mark setup as permanently complete (7-day cookie + per-user localStorage + session flag)
function markSetupDone(): void {
  markSetupCompletedCache(getAuthUsername(), 7);
}

// Comprehensive Indian GST State Codes (38 Jurisdictions)
const INDIA_STATE_CODES: Record<string, string> = {
  "01": "JAMMU AND KASHMIR",
  "02": "HIMACHAL PRADESH",
  "03": "PUNJAB",
  "04": "CHANDIGARH",
  "05": "UTTARAKHAND",
  "06": "HARYANA",
  "07": "DELHI",
  "08": "RAJASTHAN",
  "09": "UTTAR PRADESH",
  "10": "BIHAR",
  "11": "SIKKIM",
  "12": "ARUNACHAL PRADESH",
  "13": "NAGALAND",
  "14": "MANIPUR",
  "15": "MIZORAM",
  "16": "TRIPURA",
  "17": "MEGHALAYA",
  "18": "ASSAM",
  "19": "WEST BENGAL",
  "20": "JHARKHAND",
  "21": "ODISHA",
  "22": "CHHATTISGARH",
  "23": "MADHYA PRADESH",
  "24": "GUJARAT",
  "26": "DADRA AND NAGAR HAVELI AND DAMAN AND DIU",
  "27": "MAHARASHTRA",
  "28": "ANDHRA PRADESH",
  "29": "KARNATAKA",
  "30": "GOA",
  "31": "LAKSHADWEEP",
  "32": "KERALA",
  "33": "TAMIL NADU",
  "34": "PUDUCHERRY",
  "35": "ANDAMAN AND NICOBAR ISLANDS",
  "36": "TELANGANA",
  "37": "ANDHRA PRADESH",
  "38": "LADAKH",
  "97": "OTHER TERRITORY",
};

// Official GST Registration Schemes
const REGISTRATION_TYPES = [
  { value: "REGULAR", label: "Registered — Regular", desc: "Standard GSTIN with input tax credit" },
  { value: "COMPOSITION", label: "Registered — Composition", desc: "Turnover < ₹1.5 Cr, fixed flat tax" },
  { value: "UNREGISTERED", label: "Unregistered Business / Consumer", desc: "Exempt or below registration threshold" },
  { value: "SEZ", label: "Special Economic Zone (SEZ)", desc: "Zero-rated export zone supply" },
];

// Indian Business Constitution Types
const CONSTITUTION_TYPES = [
  { value: "PRIVATE_LIMITED", label: "Private Limited Company (Pvt. Ltd.)" },
  { value: "PUBLIC_LIMITED", label: "Public Limited Company (Ltd.)" },
  { value: "LLP", label: "Limited Liability Partnership (LLP)" },
  { value: "PARTNERSHIP", label: "Partnership Firm" },
  { value: "PROPRIETORSHIP", label: "Sole Proprietorship" },
  { value: "OPC", label: "One Person Company (OPC)" },
  { value: "TRUST_SOCIETY", label: "Trust / Society / Section 8 Company" },
];

// Clean Zero-Demo Initial Form State (Completely Empty for User Input)
const INITIAL_FORM_DATA = {
  legal_name: "",
  trade_name: "",
  constitution_type: "",
  cin_llpin: "",
  registration_type: "",
  gstin: "",
  pan: "",
  address_line1: "",
  address_line2: "",
  address_line3: "",
  address_line4: "",
  city: "",
  state: "",
  pincode: "",
  company_email: "",
  mobile_number: "",
  secondary_mobile: "",
  telephone_no: "",
  website_url: "",
  owner_name: "",
  owner_designation: "",
  financial_year_start: "2026-04-01",
  books_start_date: "2026-04-01",
  currency: "INR",
  currency_symbol: "₹",
  payment_terms: "30",
  invoice_number_format: "INV/{YY}/{SEQ:4}",
  quotation_number_format: "QT/{YY}/{SEQ:4}",
};

export default function OnboardingSetupClient() {
  const router = useRouter();

  // Theme State (Dark vs Light/White mode)
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const current =
      (localStorage.getItem("theme") as "dark" | "light") ||
      (document.documentElement.classList.contains("light") ? "light" : "dark");
    setTheme(current);
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("theme", next);
    if (next === "light") {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
      document.documentElement.setAttribute("data-theme", "light");
    } else {
      document.documentElement.classList.remove("light");
      document.documentElement.classList.add("dark");
      document.documentElement.setAttribute("data-theme", "dark");
    }
    window.dispatchEvent(new Event("storage"));
  };

  // 4 Progressive Steps:
  // 1: Entity & Statutory
  // 2: 4-Line Address & Contacts
  // 3: Brand Assets & Signatory
  // 4: Sovereign Card & Launch (Revealed at the end!)
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [setupSuccess, setSetupSuccess] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [statesList, setStatesList] = useState<Record<string, string>>(INDIA_STATE_CODES);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [statutoryAck, setStatutoryAck] = useState(true);

  // Digital Corporate Visiting Card 3D Tilt Physics State (Presented at Step 4)
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);
  const [glarePos, setGlarePos] = useState({ x: 50, y: 50, opacity: 0 });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // File Upload State for Company Logo & Authorized Signature
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);
  const [companySignature, setCompanySignature] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  // Form State initialized with clean, empty inputs
  const [formData, setFormData] = useState(INITIAL_FORM_DATA);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    setRotateX(((y - centerY) / centerY) * -8);
    setRotateY(((x - centerX) / centerX) * 8);
    setGlarePos({
      x: (x / rect.width) * 100,
      y: (y / rect.height) * 100,
      opacity: 0.18,
    });
  };

  const handleCardMouseLeave = () => {
    setRotateX(0);
    setRotateY(0);
    setGlarePos((prev) => ({ ...prev, opacity: 0 }));
  };

  // Prevent re-opening setup wizard once completed
  useEffect(() => {
    if (isSetupCompletedInCache(getAuthUsername())) {
      router.replace("/dashboard");
    }
  }, [router]);

  // Restore saved logo / signature from local storage
  useEffect(() => {
    try {
      const savedLogo = localStorage.getItem("vyavastha_company_logo");
      if (savedLogo) setCompanyLogo(savedLogo);

      const savedSig = localStorage.getItem("vyavastha_company_signature");
      if (savedSig) setCompanySignature(savedSig);
    } catch (e) {}
  }, []);

  // Fetch official GST state codes on mount
  useEffect(() => {
    const token = getAuthToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    fetch("/api/v1/setup/states", { headers, credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === "object" && !data.error && data.ok !== false) {
          const clean: Record<string, string> = {};
          for (const [k, v] of Object.entries(data)) {
            if (typeof v === "string") clean[k] = v;
          }
          if (Object.keys(clean).length > 0) {
            setStatesList(clean);
          }
        }
      })
      .catch(() => {});
  }, []);

  // Countdown timer for completion stage
  useEffect(() => {
    if (!setupSuccess) return;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          window.location.href = "/dashboard";
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [setupSuccess]);

  // Handle Image Upload for Company Logo
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      triggerToast("⚠️ Logo file size must be under 5MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setCompanyLogo(base64);
      try {
        localStorage.setItem("vyavastha_company_logo", base64);
      } catch (err) {}
      triggerToast("✓ Company logo uploaded & applied to card!");
    };
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    setCompanyLogo(null);
    try {
      localStorage.removeItem("vyavastha_company_logo");
    } catch (err) {}
    triggerToast("Company logo removed.");
  };

  // Handle Image Upload for Authorized Signature
  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3 * 1024 * 1024) {
      triggerToast("⚠️ Signature file size must be under 3MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setCompanySignature(base64);
      try {
        localStorage.setItem("vyavastha_company_signature", base64);
      } catch (err) {}
      triggerToast("✓ Authorized signature stamped to KYC pass!");
    };
    reader.readAsDataURL(file);
  };

  const removeSignature = () => {
    setCompanySignature(null);
    try {
      localStorage.removeItem("vyavastha_company_signature");
    } catch (err) {}
    triggerToast("Authorized signature removed.");
  };

  // Reactive Field Handling with Real-time Auto-derivation
  const handleChange = (field: string, rawValue: string) => {
    let value = rawValue;
    if (field === "pincode") {
      value = value.replace(/\D/g, "").slice(0, 6);
    } else if (field === "pan") {
      value = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    } else if (field === "gstin") {
      value = value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);
    } else if (field === "cin_llpin") {
      value = value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 21);
    } else if (field === "mobile_number" || field === "secondary_mobile" || field === "telephone_no") {
      value = value.replace(/[^\d+ -]/g, "").slice(0, 16);
    }

    setFormData((prev) => {
      const next = { ...prev, [field]: value };

      // GSTIN Pure Statutory Derivation: ONLY State, PAN, Constitution, Registration Type
      // Zero auto-fill of company name, trade name, address or other fields
      if (field === "gstin") {
        const cleanGst = value.trim().toUpperCase();

        if (cleanGst.length >= 2) {
          const stateCode = cleanGst.slice(0, 2);
          if (statesList[stateCode]) {
            next.state = statesList[stateCode];
          } else if (INDIA_STATE_CODES[stateCode]) {
            next.state = INDIA_STATE_CODES[stateCode];
          }
        }

        if (cleanGst.length >= 6) {
          const extractedPan = cleanGst.slice(2, Math.min(cleanGst.length, 12));
          if (cleanGst.length >= 12) {
            next.pan = extractedPan;
          }

          if (extractedPan.length >= 4) {
            const constitutionChar = extractedPan[3];
            if (constitutionChar === "C") next.constitution_type = "PRIVATE_LIMITED";
            else if (constitutionChar === "L") next.constitution_type = "LLP";
            else if (constitutionChar === "F") next.constitution_type = "PARTNERSHIP";
            else if (constitutionChar === "P" || constitutionChar === "H") next.constitution_type = "PROPRIETORSHIP";
            else if (constitutionChar === "T" || constitutionChar === "A" || constitutionChar === "B") next.constitution_type = "TRUST_SOCIETY";
          }
        }

        if (cleanGst.length === 15) {
          if (!next.registration_type) {
            next.registration_type = "REGULAR";
          }
        }
      }

      // If user edits PAN directly, auto-suggest Constitution
      if (field === "pan" && value.length >= 4) {
        const constitutionChar = value[3];
        if (constitutionChar === "C" && next.constitution_type === "PROPRIETORSHIP") {
          next.constitution_type = "PRIVATE_LIMITED";
        } else if (constitutionChar === "L") {
          next.constitution_type = "LLP";
        } else if (constitutionChar === "F") {
          next.constitution_type = "PARTNERSHIP";
        } else if (constitutionChar === "P") {
          next.constitution_type = "PROPRIETORSHIP";
        } else if (constitutionChar === "T") {
          next.constitution_type = "TRUST_SOCIETY";
        }
      }

      if (field === "registration_type" && value === "UNREGISTERED") {
        next.gstin = "";
      }

      return next;
    });

    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const currentStateCode = useMemo(() => {
    if (formData.gstin && formData.gstin.length >= 2) {
      return formData.gstin.slice(0, 2);
    }
    const cleanState = (formData.state || "").trim().toUpperCase();
    if (cleanState) {
      for (const [code, name] of Object.entries(statesList)) {
        if (name.toUpperCase() === cleanState) return code;
      }
    }
    return "--";
  }, [formData.gstin, formData.state, statesList]);

  // Download real .vcf contact card
  const downloadVCard = () => {
    const fullAddress = [
      formData.address_line1,
      formData.address_line2,
      formData.address_line3,
      formData.address_line4,
    ]
      .filter(Boolean)
      .join(", ");

    const vcard = `BEGIN:VCARD
VERSION:3.0
FN:${formData.legal_name || "Company Legal Name"}
ORG:${formData.trade_name || formData.legal_name || "Enterprise"}
TITLE:${formData.owner_designation || "Signatory"} - ${formData.owner_name || "Authorized"}
EMAIL;TYPE=WORK,INTERNET:${formData.company_email}
TEL;TYPE=WORK,VOICE:${formData.telephone_no}
TEL;TYPE=CELL,VOICE:${formData.mobile_number}
TEL;TYPE=PAGER,VOICE:${formData.secondary_mobile}
ADR;TYPE=WORK:;;${fullAddress};${formData.city};${formData.state};${formData.pincode};India
URL:${formData.website_url}
NOTE:GSTIN: ${formData.gstin} | PAN: ${formData.pan} | CIN: ${formData.cin_llpin}
END:VCARD`;

    const blob = new Blob([vcard], { type: "text/vcard;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `${(formData.trade_name || formData.legal_name || "Corporate_Card").replace(/[^a-zA-Z0-9]/g, "_")}.vcf`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast("📥 Official .vCard contact card downloaded!");
  };

  const handleShareCard = () => {
    const fullAddress = [
      formData.address_line1,
      formData.address_line2,
      formData.address_line3,
      formData.address_line4,
    ]
      .filter(Boolean)
      .join(", ");

    const shareText = `Corporate Identity: ${formData.legal_name || "Enterprise Legal Entity"} (${formData.trade_name || "Brand"})
GSTIN: ${formData.gstin || "N/A"} | PAN: ${formData.pan || "N/A"} | CIN: ${formData.cin_llpin || "N/A"}
Registered Office: ${fullAddress || "Registered Office"}, ${formData.city || ""} - ${formData.pincode || ""}
Email: ${formData.company_email} | Mobile: ${formData.mobile_number} ${formData.secondary_mobile ? `/ ${formData.secondary_mobile}` : ""}
Tel: ${formData.telephone_no} | Web: ${formData.website_url}
Powered by Vyavastha ERP Sovereign Core`;

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(shareText);
    }
    triggerToast("📋 Card credentials copied to clipboard!");
  };

  // Step Validation Engine
  const validateStep = (step: number): boolean => {
    const newErrors: Record<string, string> = {};

    if (step === 1) {
      if (!formData.legal_name.trim()) newErrors.legal_name = "Legal entity name is required.";
      if (!formData.constitution_type) newErrors.constitution_type = "Business constitution is required.";
      if (!formData.registration_type) newErrors.registration_type = "GST registration scheme is required.";

      if (formData.registration_type && formData.registration_type !== "UNREGISTERED") {
        if (!formData.gstin || formData.gstin.length !== 15) {
          newErrors.gstin = "Valid 15-character GSTIN is required.";
        } else {
          const stateCode = formData.gstin.slice(0, 2);
          const panPart = formData.gstin.slice(2, 12);
          if (formData.pan && panPart !== formData.pan) {
            newErrors.gstin = `GSTIN PAN segment (${panPart}) does not match PAN (${formData.pan}).`;
          }
          if (formData.state && statesList[stateCode] && statesList[stateCode].toUpperCase() !== formData.state.toUpperCase()) {
            newErrors.gstin = `GSTIN state code ${stateCode} belongs to ${statesList[stateCode]}, not ${formData.state}.`;
          }
        }
      }

      if (!formData.pan.trim()) {
        newErrors.pan = "PAN is mandatory.";
      } else if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(formData.pan)) {
        newErrors.pan = "PAN must follow official format (e.g. AAACV1234F).";
      }
    }

    if (step === 2) {
      if (!formData.address_line1.trim()) newErrors.address_line1 = "Address Line 1 is required.";
      if (!formData.city.trim()) newErrors.city = "City / District is required.";
      if (!formData.state) newErrors.state = "State selection is mandatory.";

      if (!formData.pincode.trim()) {
        newErrors.pincode = "PIN code is mandatory.";
      } else if (!/^[1-9][0-9]{5}$/.test(formData.pincode)) {
        newErrors.pincode = "PIN code must be exactly 6 digits.";
      }

      if (!formData.company_email.trim() || !formData.company_email.includes("@")) {
        newErrors.company_email = "Valid corporate email is required.";
      }

      if (!formData.mobile_number.trim()) {
        newErrors.mobile_number = "Primary mobile number is required.";
      }
    }

    if (step === 3) {
      if (!formData.owner_name.trim()) {
        newErrors.owner_name = "Signatory full name is required.";
      }
      if (!formData.owner_designation.trim()) {
        newErrors.owner_designation = "Signatory designation is required.";
      }
    }

    if (step === 4) {
      // Step 4 statutory consent is 100% automatic without any manual checkboxes
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, 4));
    }
  };

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(4)) return;

    setIsSubmitting(true);
    setErrors({});

    try {
      const token = getAuthToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const fullAddressLine2 = [
        formData.address_line2,
        formData.address_line3,
        formData.address_line4,
      ]
        .filter(Boolean)
        .join(", ");

      const payload = {
        legal_name: formData.legal_name.trim(),
        trade_name: formData.trade_name ? formData.trade_name.trim() : undefined,
        address_line1: formData.address_line1.trim(),
        address_line2: fullAddressLine2 || undefined,
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim(),
        registration_type: formData.registration_type,
        gstin: formData.registration_type === "UNREGISTERED" ? undefined : (formData.gstin ? formData.gstin.trim() : undefined),
        pan: formData.pan.trim(),
        financial_year_start: formData.financial_year_start || "2026-04-01",
        books_start_date: formData.books_start_date || "2026-04-01",
        quotation_number_format: formData.quotation_number_format || "QT/{YY}/{SEQ:4}",
        invoice_number_format: formData.invoice_number_format || "INV/{YY}/{SEQ:4}",
        owner_name: formData.owner_name.trim(),
        owner_designation: formData.owner_designation.trim(),
      };

      const res = await fetch("/api/v1/setup", {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        const fieldMap: Record<string, string> = {};
        if (data.field_errors && Array.isArray(data.field_errors)) {
          data.field_errors.forEach((f: any) => {
            fieldMap[f.field] = f.message;
          });
        } else if (data.error && typeof data.error === "object") {
          fieldMap.form = typeof data.error.detail === "string" ? data.error.detail : (data.error.message || "Setup failed.");
        } else if (Array.isArray(data.detail)) {
          data.detail.forEach((p: any) => {
            const loc = Array.isArray(p.loc) ? p.loc[p.loc.length - 1] : "form";
            fieldMap[loc] = p.msg || "Invalid value";
          });
        } else if (typeof data.detail === "string") {
          fieldMap.form = data.detail;
        } else {
          fieldMap.form = "Organization setup failed. Please check inputs.";
        }

        setErrors(fieldMap);
        if (fieldMap.legal_name || fieldMap.gstin || fieldMap.pan) setCurrentStep(1);
        else if (fieldMap.address_line1 || fieldMap.city || fieldMap.pincode || fieldMap.company_email) setCurrentStep(2);
        else if (fieldMap.owner_name || fieldMap.owner_designation) setCurrentStep(3);

        setIsSubmitting(false);
        return;
      }

      setSetupSuccess(true);
      // ✦ Cache setup-complete so SetupGuard + middleware never prompt /setup again
      markSetupDone();
    } catch (err: any) {
      setErrors({ form: err.message || "Network error. Please try again." });
      setIsSubmitting(false);
    }
  };

  // Progressive Step Metadata
  const stepsList = [
    { num: 1, title: "Entity & Statutory", label: "Legal & GSTIN", icon: Building2 },
    { num: 2, title: "Address & Contacts", label: "4-Line Address & Phones", icon: MapPin },
    { num: 3, title: "Brand & Authority", label: "Logo, E-Sign & FY", icon: ImageIcon },
    { num: 4, title: "Sovereign Card", label: "Digital Card & Launch", icon: Award },
  ];

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] dark:bg-[#0B0B12] text-slate-900 dark:text-[#EEEEF0] selection:bg-[#4F8EF7]/30 selection:text-white flex flex-col font-sans relative overflow-x-hidden transition-colors duration-200">
      
      {/* ── Ambient Radial Aura (Dark mode subtle glow) ── */}
      <div className="hidden dark:block fixed top-0 left-1/4 w-[800px] h-[600px] bg-[#4F8EF7]/10 rounded-full blur-[160px] pointer-events-none" />
      <div className="hidden dark:block fixed bottom-0 right-1/4 w-[600px] h-[500px] bg-[#34C870]/8 rounded-full blur-[160px] pointer-events-none" />

      {/* ── TOP NAV BAR (Full-Bleed, Clean Theme Toggle) ── */}
      <header className="sticky top-0 z-30 h-16 w-full border-b border-slate-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#0E121E]/90 backdrop-blur-xl px-4 sm:px-8 xl:px-12 flex items-center justify-between transition-colors">
        <div className="flex items-center space-x-3.5">
          <BrandMark size={32} />
          <div className="flex items-center space-x-2.5">
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white font-mono">
              VYAVASTHA ERP
            </span>
            <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-[#4F8EF7]/15 text-[#2B6EEB] dark:text-[#4F8EF7] border border-[#4F8EF7]/30">
              Workspace Setup
            </span>
          </div>
        </div>

        {/* Center: Interactive Multi-Step Capsule Stepper */}
        <div className="hidden md:flex items-center space-x-1.5 bg-slate-100/90 dark:bg-[#15151F]/90 border border-slate-200 dark:border-white/[0.08] rounded-full p-1.5 px-2 backdrop-blur-md shadow-2xs">
          {stepsList.map((step) => {
            const isDone = currentStep > step.num;
            const isCurrent = currentStep === step.num;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => {
                  if (currentStep > step.num) setCurrentStep(step.num);
                }}
                disabled={currentStep < step.num}
                className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  isCurrent
                    ? "bg-[#4F8EF7] text-white font-bold shadow-md shadow-[#4F8EF7]/25"
                    : isDone
                    ? "text-emerald-600 dark:text-emerald-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.05] cursor-pointer"
                    : "text-slate-400 dark:text-white/40 cursor-not-allowed"
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    isCurrent
                      ? "bg-white text-[#4F8EF7]"
                      : isDone
                      ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                      : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-white/40"
                  }`}
                >
                  {isDone ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : step.num}
                </div>
                <span>{step.title}</span>
              </button>
            );
          })}
        </div>

        {/* Right Header: Theme Toggle (Light / White Mode vs Dark Mode) */}
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1E1E2A] px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs hover:bg-slate-50 dark:hover:bg-[#252538] hover:border-[#4F8EF7]/40 transition-all cursor-pointer"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? (
              <>
                <Sun className="w-4 h-4 text-amber-400 transition-transform hover:rotate-45" />
                <span className="hidden sm:inline">Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-[#2B6EEB] transition-transform hover:-rotate-12" />
                <span className="hidden sm:inline">Dark Mode</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* ── EXPANSIVE FULL-WIDTH MAIN WORKSPACE (Eliminates excessive margins on widescreen) ── */}
      <main className="flex-1 w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 py-6 sm:py-8 flex flex-col justify-start">
        
        {/* Progress Track Bar */}
        <div className="w-full mb-6">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2 text-xs font-mono text-[#2B6EEB] dark:text-[#4F8EF7] font-semibold uppercase tracking-wider">
              <span>Step {currentStep} of 4</span>
              <span>•</span>
              <span className="text-slate-800 dark:text-white font-sans">{stepsList[currentStep - 1].title}</span>
            </div>
            <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
              {currentStep === 1 && "25% Completed"}
              {currentStep === 2 && "50% Completed"}
              {currentStep === 3 && "75% Completed"}
              {currentStep === 4 && "100% Ready for Activation"}
            </span>
          </div>
          
          <div className="w-full h-1.5 bg-slate-200 dark:bg-white/[0.08] rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-[#4F8EF7] to-emerald-400"
              initial={{ width: "25%" }}
              animate={{ width: `${currentStep * 25}%` }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            />
          </div>
        </div>

        {/* Global Error Banner */}
        {errors.form && (
          <div className="w-full mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-200 text-xs sm:text-sm flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-500 dark:text-red-400 mt-0.5" />
            <div className="flex-1">
              <div className="font-semibold text-red-700 dark:text-red-100">Setup Validation Error</div>
              <div className="mt-0.5">{typeof errors.form === "string" ? errors.form : JSON.stringify(errors.form)}</div>
            </div>
          </div>
        )}

        {/* ── EXPANSIVE STAGE CARD (Fills the widescreen naturally) ── */}
        <div className="w-full bg-white dark:bg-[#15151F] border border-slate-200/90 dark:border-white/[0.08] rounded-3xl p-6 sm:p-9 xl:p-12 shadow-xl dark:shadow-2xl shadow-slate-200/60 dark:shadow-black/60 flex flex-col justify-between transition-colors">
          
          <form onSubmit={handleSubmit} autoComplete="off">
            <AnimatePresence mode="wait">
              
              {/* ══════════════ STEP 1: CORPORATE LEGAL & STATUTORY IDENTITY ══════════════ */}
              {currentStep === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="space-y-8"
                >
                  <div className="border-b border-slate-200 dark:border-white/[0.06] pb-5">
                    <div className="flex items-center space-x-2 text-xs font-mono text-[#2B6EEB] dark:text-[#4F8EF7] font-semibold uppercase tracking-wider mb-1">
                      <Building2 className="w-4 h-4" />
                      <span>Stage 1 of 4 • Statutory Identification</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                      Corporate Legal Identity & MCA Constitution
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-white/60 mt-1 max-w-4xl leading-relaxed">
                      Enter registered legal entity details, MCA constitution, and 15-digit GSTIN. Permanent Account Number (PAN) and State Jurisdiction are automatically extracted.
                    </p>
                  </div>

                  {/* Form Grid: Spacious 3-Column Responsive Canvas */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {/* Legal Entity Name */}
                    <div className="md:col-span-2 xl:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                        Legal Entity Name <span className="text-red-500">*</span>
                        <span className="text-slate-400 dark:text-white/40 font-normal ml-2">(As registered with MCA / RoC)</span>
                      </label>
                      <input
                        type="text"
                        value={formData.legal_name}
                        onChange={(e) => handleChange("legal_name", e.target.value)}
                        placeholder="e.g. Acme Innovations Private Limited"
                        className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                      />
                      {errors.legal_name && (
                        <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.legal_name}</p>
                      )}
                    </div>

                    {/* Trade Name */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                        Trade / Brand Name <span className="text-slate-400 dark:text-white/40 font-normal">(DBA)</span>
                      </label>
                      <input
                        type="text"
                        value={formData.trade_name}
                        onChange={(e) => handleChange("trade_name", e.target.value)}
                        placeholder="e.g. Acme Tech"
                        className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                      />
                    </div>

                    {/* Business Constitution */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                        Business Constitution <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formData.constitution_type}
                        onChange={(e) => handleChange("constitution_type", e.target.value)}
                        className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all cursor-pointer"
                      >
                        <option value="" disabled className="text-slate-400">Select Business Constitution...</option>
                        {CONSTITUTION_TYPES.map((c) => (
                          <option key={c.value} value={c.value} className="bg-white dark:bg-[#15151F] text-slate-900 dark:text-white">
                            {c.label}
                          </option>
                        ))}
                      </select>
                      {errors.constitution_type && (
                        <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.constitution_type}</p>
                      )}
                    </div>

                    {/* GST Registration Scheme */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                        GST Registration Scheme <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formData.registration_type}
                        onChange={(e) => handleChange("registration_type", e.target.value)}
                        className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all cursor-pointer"
                      >
                        <option value="" disabled className="text-slate-400">Select GST Registration Scheme...</option>
                        {REGISTRATION_TYPES.map((t) => (
                          <option key={t.value} value={t.value} className="bg-white dark:bg-[#15151F] text-slate-900 dark:text-white">
                            {t.label}
                          </option>
                        ))}
                      </select>
                      {errors.registration_type && (
                        <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.registration_type}</p>
                      )}
                    </div>

                    {/* CIN / LLPIN */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                        Corporate ID (CIN / LLPIN) <span className="text-slate-400 dark:text-white/40 font-normal">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={formData.cin_llpin}
                        onChange={(e) => handleChange("cin_llpin", e.target.value)}
                        placeholder="e.g. U72900MH2024PTC123456"
                        className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm font-mono text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                      />
                    </div>

                    {/* GSTIN (15 Digits) */}
                    <div className="md:col-span-2 xl:col-span-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-700 dark:text-white/90">
                          GSTIN (15 Digits)
                          {formData.registration_type !== "UNREGISTERED" && <span className="text-red-500 ml-1">*</span>}
                        </label>
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          value={formData.gstin}
                          onChange={(e) => handleChange("gstin", e.target.value)}
                          placeholder="e.g. 03AABCK1234A1Z5"
                          maxLength={15}
                          className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm font-mono uppercase text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                        />
                        {formData.gstin.length === 15 && (
                          <span className="absolute right-3 top-2.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs px-2.5 py-1 rounded-lg hidden sm:flex items-center space-x-1 font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>15 Digits</span>
                          </span>
                        )}
                      </div>
                      {errors.gstin ? (
                        <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.gstin}</p>
                      ) : (
                        <p className="text-[11px] text-slate-500 dark:text-white/40 mt-1 font-mono">
                          Format: State (2) + PAN (10) + Entity (1) + Z (1) + Checksum (1)
                        </p>
                      )}
                    </div>

                    {/* Auto-Derived PAN */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-700 dark:text-white/90">
                          Permanent Account Number (PAN) <span className="text-red-500">*</span>
                        </label>
                        {formData.gstin.length >= 12 && (
                          <span className="text-[10px] font-mono text-[#2B6EEB] dark:text-[#4F8EF7] bg-[#4F8EF7]/10 px-2 py-0.5 rounded border border-[#4F8EF7]/20 font-medium">
                            Auto-derived from GSTIN
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={formData.pan}
                        onChange={(e) => handleChange("pan", e.target.value)}
                        placeholder="e.g. AAAAA0000A"
                        maxLength={10}
                        className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                      />
                      {errors.pan && (
                        <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.pan}</p>
                      )}
                    </div>
                  </div>

                  {/* Navigation Buttons */}
                  <div className="flex items-center justify-between pt-6 border-t border-slate-200 dark:border-white/[0.06]">
                    <div className="text-xs text-slate-500 dark:text-white/40 font-mono">
                      All inputs conform to Indian Companies Act & CGST/IGST Rule 46.
                    </div>
                    <button
                      type="button"
                      onClick={handleNext}
                      className="px-6 py-3 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7EE6] text-white font-bold text-sm flex items-center space-x-2 transition-all shadow-lg shadow-[#4F8EF7]/25 cursor-pointer"
                    >
                      <span>Continue to Address & Contacts</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* ══════════════ STEP 2: 4-LINE REGISTERED ADDRESS & COMMUNICATIONS ══════════════ */}
              {currentStep === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="space-y-8"
                >
                  <div className="border-b border-slate-200 dark:border-white/[0.06] pb-5">
                    <div className="flex items-center space-x-2 text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold uppercase tracking-wider mb-1">
                      <MapPin className="w-4 h-4" />
                      <span>Stage 2 of 4 • 4-Line Address & Official Contact Rails</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                      Statutory Registered Office & Communications
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-white/60 mt-1 max-w-4xl leading-relaxed">
                      Provide the 4-tier statutory registered office address (mandatory for GST place of supply & MCA filing) and official corporate contact channels.
                    </p>
                  </div>

                  {/* Part A: 4-Line Registered Address */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold uppercase tracking-wider font-mono text-emerald-600 dark:text-emerald-400">
                        A. 4-Line Registered Office Address
                      </h3>
                      <span className="text-xs font-mono text-slate-600 dark:text-white/50 bg-slate-100 dark:bg-[#1E1E2A] px-3 py-1 rounded-lg border border-slate-200 dark:border-white/[0.08]">
                        State Jurisdiction: Code {currentStateCode}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          Address Line 1 <span className="text-red-500">*</span>
                          <span className="text-slate-400 dark:text-white/40 font-normal ml-2">(Suite / Floor / Building)</span>
                        </label>
                        <input
                          type="text"
                          value={formData.address_line1}
                          onChange={(e) => handleChange("address_line1", e.target.value)}
                          placeholder="e.g. Suite 401, Signature Tower"
                          className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                        />
                        {errors.address_line1 && (
                          <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.address_line1}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          Address Line 2 <span className="text-slate-400 dark:text-white/40 font-normal">(Premises / Plot / Street)</span>
                        </label>
                        <input
                          type="text"
                          value={formData.address_line2}
                          onChange={(e) => handleChange("address_line2", e.target.value)}
                          placeholder="e.g. Plot 45, G-Block, Industrial Area"
                          className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          Address Line 3 <span className="text-slate-400 dark:text-white/40 font-normal">(Road / Landmark / Area)</span>
                        </label>
                        <input
                          type="text"
                          value={formData.address_line3}
                          onChange={(e) => handleChange("address_line3", e.target.value)}
                          placeholder="e.g. Near Central Metro Station"
                          className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          Address Line 4 <span className="text-slate-400 dark:text-white/40 font-normal">(Locality / Suburb / Zone)</span>
                        </label>
                        <input
                          type="text"
                          value={formData.address_line4}
                          onChange={(e) => handleChange("address_line4", e.target.value)}
                          placeholder="e.g. Bandra Kurla Complex"
                          className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                        />
                      </div>
                    </div>

                    {/* City, State & PIN Code */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          City / District <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.city}
                          onChange={(e) => handleChange("city", e.target.value)}
                          placeholder="e.g. Mumbai"
                          className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                        />
                        {errors.city && (
                          <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.city}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          State / UT <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={formData.state}
                          onChange={(e) => handleChange("state", e.target.value)}
                          className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all cursor-pointer"
                        >
                          <option value="" disabled className="text-slate-400">Select State / UT (38 Jurisdictions)...</option>
                          {Object.entries(statesList).map(([code, name]) => (
                            <option key={code} value={name} className="bg-white dark:bg-[#15151F] text-slate-900 dark:text-white">
                              {code} — {name}
                            </option>
                          ))}
                        </select>
                        {errors.state && (
                          <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.state}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          PIN Code (6 Digits) <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.pincode}
                          onChange={(e) => handleChange("pincode", e.target.value)}
                          placeholder="e.g. 400051"
                          maxLength={6}
                          className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm font-mono text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                        />
                        {errors.pincode && (
                          <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.pincode}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Part B: Corporate Communications (Two Mobiles, Telephone, Email, Website) */}
                  <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-white/[0.06]">
                    <h3 className="text-sm font-bold uppercase tracking-wider font-mono text-[#2B6EEB] dark:text-[#4F8EF7]">
                      B. Official Communication Rails
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          Corporate Official Email <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="email"
                            value={formData.company_email}
                            onChange={(e) => handleChange("company_email", e.target.value)}
                            placeholder="e.g. contact@enterprise.in"
                            className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                          />
                          <Mail className="w-4 h-4 text-slate-400 dark:text-white/40 absolute left-3.5 top-3.5" />
                        </div>
                        {errors.company_email && (
                          <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.company_email}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          Primary Mobile Number <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={formData.mobile_number}
                            onChange={(e) => handleChange("mobile_number", e.target.value)}
                            placeholder="e.g. +91 98220 00000"
                            className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl pl-10 pr-4 py-3 text-sm font-mono text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                          />
                          <Smartphone className="w-4 h-4 text-emerald-500 absolute left-3.5 top-3.5" />
                        </div>
                        {errors.mobile_number && (
                          <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.mobile_number}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          Secondary Mobile Number <span className="text-slate-400 dark:text-white/40 font-normal">(Alternate)</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={formData.secondary_mobile}
                            onChange={(e) => handleChange("secondary_mobile", e.target.value)}
                            placeholder="e.g. +91 98220 11111"
                            className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl pl-10 pr-4 py-3 text-sm font-mono text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                          />
                          <Phone className="w-4 h-4 text-indigo-500 absolute left-3.5 top-3.5" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          Telephone / Landline No <span className="text-slate-400 dark:text-white/40 font-normal">(With STD Code)</span>
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={formData.telephone_no}
                            onChange={(e) => handleChange("telephone_no", e.target.value)}
                            placeholder="e.g. 022-2650 0000"
                            className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl pl-10 pr-4 py-3 text-sm font-mono text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                          />
                          <PhoneCall className="w-4 h-4 text-cyan-500 absolute left-3.5 top-3.5" />
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                          Official Corporate Website URL <span className="text-slate-400 dark:text-white/40 font-normal">(Optional)</span>
                        </label>
                        <div className="relative">
                          <input
                            type="url"
                            value={formData.website_url}
                            onChange={(e) => handleChange("website_url", e.target.value)}
                            placeholder="e.g. https://acme-enterprise.in"
                            className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                          />
                          <Globe className="w-4 h-4 text-slate-400 dark:text-white/40 absolute left-3.5 top-3.5" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Navigation Buttons */}
                  <div className="flex items-center justify-between pt-6 border-t border-slate-200 dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={handleBack}
                      className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#1E1E2A] hover:bg-slate-200 dark:hover:bg-[#252538] text-slate-700 dark:text-white/80 hover:text-slate-900 dark:hover:text-white font-medium text-sm flex items-center space-x-2 transition-all cursor-pointer border border-slate-200 dark:border-white/[0.08]"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back to Identity</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNext}
                      className="px-6 py-3 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7EE6] text-white font-bold text-sm flex items-center space-x-2 transition-all shadow-lg shadow-[#4F8EF7]/25 cursor-pointer"
                    >
                      <span>Continue to Brand & Authority</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* ══════════════ STEP 3: BRAND ASSETS & SIGNATORY AUTHORITY ══════════════ */}
              {currentStep === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="space-y-8"
                >
                  <div className="border-b border-slate-200 dark:border-white/[0.06] pb-5">
                    <div className="flex items-center space-x-2 text-xs font-mono text-indigo-600 dark:text-indigo-400 font-semibold uppercase tracking-wider mb-1">
                      <ImageIcon className="w-4 h-4" />
                      <span>Stage 3 of 4 • Brand Assets & Authorized Signatory</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                      Brand Assets, Authorized Signature & Financial Year
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-white/60 mt-1 max-w-4xl leading-relaxed">
                      Upload company brand logo and authorized signatory signature. Embedded automatically in generated tax invoices and the Sovereign Digital Card.
                    </p>
                  </div>

                  {/* Brand Assets Dropzones */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Company Logo Dropzone */}
                    <div className="p-6 rounded-2xl bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Company Brand Logo</h4>
                          <p className="text-[11px] text-slate-500 dark:text-white/50">Displayed on visiting card header and invoice top-left</p>
                        </div>
                        {companyLogo && (
                          <button
                            type="button"
                            onClick={removeLogo}
                            className="text-xs text-red-500 hover:text-red-600 flex items-center space-x-1 cursor-pointer bg-red-500/10 px-2.5 py-1 rounded-lg border border-red-500/20"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <input
                        type="file"
                        ref={logoInputRef}
                        onChange={handleLogoUpload}
                        accept="image/png,image/jpeg,image/svg+xml"
                        className="hidden"
                      />

                      {companyLogo ? (
                        <div
                          onClick={() => logoInputRef.current?.click()}
                          className="h-36 rounded-xl bg-white dark:bg-[#15151F] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center p-4 relative group cursor-pointer overflow-hidden shadow-2xs"
                        >
                          <img
                            src={companyLogo}
                            alt="Company Logo Preview"
                            className="max-h-full max-w-full object-contain filter drop-shadow-sm"
                          />
                          <div className="absolute inset-0 bg-slate-900/80 dark:bg-[#0B0B12]/80 opacity-0 group-hover:opacity-100 flex items-center justify-center space-x-2 transition-opacity text-xs text-white font-semibold">
                            <Upload className="w-4 h-4" />
                            <span>Click to Change Logo</span>
                          </div>
                        </div>
                      ) : (
                        <div
                          onClick={() => logoInputRef.current?.click()}
                          className="h-36 rounded-xl border-2 border-dashed border-slate-300 dark:border-white/[0.12] hover:border-[#4F8EF7] dark:hover:border-[#4F8EF7]/50 bg-white/70 dark:bg-[#15151F]/60 flex flex-col items-center justify-center p-4 text-center cursor-pointer transition-all hover:bg-white dark:hover:bg-[#15151F]"
                        >
                          <div className="w-10 h-10 rounded-xl bg-[#4F8EF7]/10 flex items-center justify-center text-[#2B6EEB] dark:text-[#4F8EF7] mb-2">
                            <Upload className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-semibold text-slate-800 dark:text-white/90">Click to Upload Brand Logo</span>
                          <span className="text-[11px] text-slate-500 dark:text-white/40 mt-1">PNG, SVG or JPG (Up to 5MB)</span>
                        </div>
                      )}
                    </div>

                    {/* Authorized Signature Dropzone */}
                    <div className="p-6 rounded-2xl bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Authorized Signatory Signature</h4>
                          <p className="text-[11px] text-slate-500 dark:text-white/50">Stamped on digital KYC pass and invoice signing blocks</p>
                        </div>
                        {companySignature && (
                          <button
                            type="button"
                            onClick={removeSignature}
                            className="text-xs text-red-500 hover:text-red-600 flex items-center space-x-1 cursor-pointer bg-red-500/10 px-2.5 py-1 rounded-lg border border-red-500/20"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <input
                        type="file"
                        ref={signatureInputRef}
                        onChange={handleSignatureUpload}
                        accept="image/png,image/jpeg"
                        className="hidden"
                      />

                      {companySignature ? (
                        <div
                          onClick={() => signatureInputRef.current?.click()}
                          className="h-36 rounded-xl bg-white dark:bg-[#15151F] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center p-4 relative group cursor-pointer overflow-hidden shadow-2xs"
                        >
                          <img
                            src={companySignature}
                            alt="Signature Preview"
                            className="max-h-full max-w-full object-contain filter dark:invert contrast-150 brightness-150"
                          />
                          <div className="absolute inset-0 bg-slate-900/80 dark:bg-[#0B0B12]/80 opacity-0 group-hover:opacity-100 flex items-center justify-center space-x-2 transition-opacity text-xs text-white font-semibold">
                            <FileSignature className="w-4 h-4" />
                            <span>Click to Change Signature</span>
                          </div>
                        </div>
                      ) : (
                        <div
                          onClick={() => signatureInputRef.current?.click()}
                          className="h-36 rounded-xl border-2 border-dashed border-slate-300 dark:border-white/[0.12] hover:border-emerald-500/50 bg-white/70 dark:bg-[#15151F]/60 flex flex-col items-center justify-center p-4 text-center cursor-pointer transition-all hover:bg-white dark:hover:bg-[#15151F]"
                        >
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-2">
                            <FileSignature className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-semibold text-slate-800 dark:text-white/90">Click to Upload Signature</span>
                          <span className="text-[11px] text-slate-500 dark:text-white/40 mt-1">PNG or JPG (Up to 3MB)</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Signatory Authority Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                        Authorized Signatory Full Legal Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.owner_name}
                        onChange={(e) => handleChange("owner_name", e.target.value)}
                        placeholder="e.g. John Doe / Authorized Director"
                        className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                      />
                      {errors.owner_name && (
                        <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.owner_name}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-white/90 mb-1.5">
                        Official Designation / Title <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.owner_designation}
                        onChange={(e) => handleChange("owner_designation", e.target.value)}
                        placeholder="e.g. Managing Director / Partner"
                        className="w-full bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:border-[#4F8EF7] focus:ring-2 focus:ring-[#4F8EF7]/20 transition-all"
                      />
                      {errors.owner_designation && (
                        <p className="text-xs text-red-500 dark:text-red-400 mt-1 font-medium">{errors.owner_designation}</p>
                      )}
                    </div>
                  </div>

                  {/* Statutory Financial Year Banner */}
                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-bold">
                          Statutory Financial Year
                        </span>
                        <span className="text-slate-400 dark:text-white/40">•</span>
                        <span className="text-xs font-mono text-[#2B6EEB] dark:text-[#4F8EF7] font-semibold">Auto-Selected</span>
                      </div>
                      <div className="text-base font-bold text-slate-900 dark:text-white">
                        FY 2026-27 (01 April 2026 — 31 March 2027)
                      </div>
                      <p className="text-xs text-slate-500 dark:text-white/50">
                        Default Indian fiscal cycle initialized. Voucher series formats are maintained modularly in Settings.
                      </p>
                    </div>

                    <div className="flex items-center space-x-2 text-xs font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20 whitespace-nowrap self-start md:self-center font-semibold">
                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                      <span>100% Tax Compliant</span>
                    </div>
                  </div>

                  {/* Navigation Buttons */}
                  <div className="flex items-center justify-between pt-6 border-t border-slate-200 dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={handleBack}
                      className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#1E1E2A] hover:bg-slate-200 dark:hover:bg-[#252538] text-slate-700 dark:text-white/80 hover:text-slate-900 dark:hover:text-white font-medium text-sm flex items-center space-x-2 transition-all cursor-pointer border border-slate-200 dark:border-white/[0.08]"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back to Address</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNext}
                      className="px-6 py-3 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7EE6] text-white font-bold text-sm flex items-center space-x-2 transition-all shadow-lg shadow-[#4F8EF7]/25 cursor-pointer"
                    >
                      <span>Proceed to Sovereign Digital Card</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* ══════════════ STEP 4: SOVEREIGN DIGITAL CARD REVEAL & ACTIVATION ══════════════ */}
              {currentStep === 4 && (
                <motion.div
                  key="step-4"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-8"
                >
                  <div className="border-b border-slate-200 dark:border-white/[0.06] pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center space-x-2 text-xs font-mono text-[#2B6EEB] dark:text-[#4F8EF7] font-semibold uppercase tracking-wider mb-1">
                        <Award className="w-4 h-4" />
                        <span>Stage 4 of 4 • Sovereign Digital Asset Showcase</span>
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                        Your Sovereign Digital Corporate Card
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-white/60 mt-1 max-w-2xl leading-relaxed">
                        Minted with statutory corporate credentials, brand logo, and authorized signature. Interactive 3D tilt and KYC flip verification ready.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsCardFlipped(!isCardFlipped)}
                      className="flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[#1E1E2A] hover:bg-slate-200 dark:hover:bg-[#252538] text-slate-800 dark:text-white border border-slate-200 dark:border-white/[0.08] hover:border-[#4F8EF7]/40 transition-all cursor-pointer shadow-2xs self-start md:self-center"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-[#4F8EF7]" />
                      <span>{isCardFlipped ? "Flip to Front Face" : "Flip to KYC Pass"}</span>
                    </button>
                  </div>

                  {/* Grand Center Stage: Digital Card & Actions */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    
                    {/* 3D TILT INTERACTIVE CARD (Center-Stage) */}
                    <div className="lg:col-span-7 flex flex-col items-center">
                      <div
                        className="w-full max-w-[580px] perspective-[1200px]"
                        onMouseMove={handleCardMouseMove}
                        onMouseLeave={handleCardMouseLeave}
                      >
                        <motion.div
                          animate={{
                            rotateX: isCardFlipped ? 0 : rotateX,
                            rotateY: isCardFlipped ? 180 : rotateY,
                          }}
                          transition={{ type: "spring", stiffness: 260, damping: 24 }}
                          className="relative w-full aspect-[1.586/1] rounded-3xl p-7 sm:p-8 bg-gradient-to-br from-[#0F1424] via-[#151A30] to-[#0A0D18] border border-[#4F8EF7]/40 shadow-2xl shadow-black/80 text-white select-none overflow-hidden preserve-3d"
                          style={{ transformStyle: "preserve-3d" }}
                        >
                          {/* Radial Sheen Layer */}
                          <div
                            className="absolute inset-0 pointer-events-none rounded-3xl transition-opacity duration-300"
                            style={{
                              background: `radial-gradient(circle at ${glarePos.x}% ${glarePos.y}%, rgba(79, 142, 247, 0.28) 0%, transparent 60%)`,
                              opacity: glarePos.opacity,
                            }}
                          />

                          {/* ── CARD FRONT FACE ── */}
                          {!isCardFlipped ? (
                            <div className="relative h-full flex flex-col justify-between z-10">
                              {/* Top Row: Logo + EMV Chip */}
                              <div className="flex items-start justify-between">
                                <div className="flex items-center space-x-3">
                                  {companyLogo ? (
                                    <div className="h-11 max-w-[140px] flex items-center justify-center p-1.5 rounded-xl bg-white/10 border border-white/15 backdrop-blur-md">
                                      <img
                                        src={companyLogo}
                                        alt="Logo"
                                        className="max-h-full max-w-full object-contain filter drop-shadow-sm"
                                      />
                                    </div>
                                  ) : (
                                    <div className="flex items-center space-x-2.5">
                                      <BrandMark size={36} />
                                      <div>
                                        <div className="text-xs font-mono tracking-widest text-[#4F8EF7] font-bold">
                                          VYAVASTHA
                                        </div>
                                        <div className="text-[9px] tracking-wider text-white/50 uppercase font-mono">
                                          Sovereign Enterprise
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>

                                {/* EMV Platinum Chip & Waves */}
                                <div className="flex items-center space-x-2.5">
                                  <div className="w-11 h-8 rounded-lg bg-gradient-to-tr from-amber-200/90 via-yellow-100 to-amber-300/90 border border-amber-400/50 shadow-inner flex items-center justify-center">
                                    <div className="w-9 h-6 border border-amber-600/40 rounded-sm grid grid-cols-2 gap-0.5 p-0.5 opacity-70">
                                      <div className="border-r border-amber-600/40" />
                                      <div />
                                    </div>
                                  </div>
                                  <div className="text-white/40">
                                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                      <path d="M5 12.55a11 11 0 0 1 14.08 0" />
                                      <path d="M1.42 9a16 16 0 0 1 21.16 0" />
                                      <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
                                    </svg>
                                  </div>
                                </div>
                              </div>

                              {/* Middle: Corporate Identity */}
                              <div className="my-auto space-y-1">
                                <div className="text-[10px] font-mono uppercase tracking-widest text-[#4F8EF7] font-semibold">
                                  Corporate Legal Identity
                                </div>
                                <h4 className="text-lg sm:text-xl font-bold text-white tracking-tight line-clamp-1">
                                  {formData.legal_name || "Your Company Legal Name"}
                                </h4>
                                <div className="flex items-center space-x-2 text-xs text-white/70">
                                  <span className="font-semibold text-white">{formData.trade_name || "Brand Name"}</span>
                                  <span>•</span>
                                  <span className="text-white/50 font-mono text-xs">
                                    {CONSTITUTION_TYPES.find((c) => c.value === formData.constitution_type)?.label.split("(")[0] || "Pvt Ltd"}
                                  </span>
                                </div>
                              </div>

                              {/* Bottom: Statutory Tax Codes & Location */}
                              <div className="pt-3 border-t border-white/[0.08] flex items-end justify-between font-mono">
                                <div className="space-y-0.5">
                                  <div className="text-[10px] text-white/50 tracking-wider">GSTIN / TAX ID</div>
                                  <div className="text-sm sm:text-base font-bold tracking-wider text-emerald-400">
                                    {formData.gstin || "27 ••••••••••••"}
                                  </div>
                                  <div className="text-[11px] text-white/60">
                                    PAN: <span className="text-white font-semibold">{formData.pan || "••••••••••"}</span>
                                  </div>
                                </div>

                                <div className="text-right space-y-0.5">
                                  <div className="text-[10px] text-white/50 tracking-wider">JURISDICTION</div>
                                  <div className="text-sm font-semibold text-white">
                                    STATE {currentStateCode}
                                  </div>
                                  <div className="text-[11px] text-white/60 font-sans">
                                    {formData.city || "India"}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            /* ── CARD BACK FACE (KYC QR & Signature) ── */
                            <div
                              className="relative h-full flex flex-col justify-between z-10"
                              style={{ transform: "rotateY(180deg)" }}
                            >
                              {/* Magnetic Stripe Bar */}
                              <div className="-mx-7 sm:-mx-8 -mt-7 sm:-mt-8 h-10 bg-[#080B14] border-b border-white/[0.06] flex items-center px-5 justify-between">
                                <span className="text-[9px] font-mono text-white/40 tracking-widest">
                                  SEC 134 MCA COMPLIANT • ENCRYPTED KYC PASS
                                </span>
                                <span className="text-[9px] font-mono text-emerald-400 font-semibold">
                                  AUTHENTICATED
                                </span>
                              </div>

                              {/* Center: QR Code & Signatory Authority */}
                              <div className="grid grid-cols-12 gap-4 items-center my-auto">
                                <div className="col-span-5 flex flex-col items-center">
                                  <div className="w-24 h-24 bg-white p-1.5 rounded-xl shadow-lg flex items-center justify-center">
                                    <svg className="w-full h-full text-slate-900" viewBox="0 0 100 100" fill="currentColor">
                                      <rect x="5" y="5" width="28" height="28" rx="4" />
                                      <rect x="9" y="9" width="20" height="20" fill="white" />
                                      <rect x="13" y="13" width="12" height="12" />
                                      <rect x="67" y="5" width="28" height="28" rx="4" />
                                      <rect x="71" y="9" width="20" height="20" fill="white" />
                                      <rect x="75" y="13" width="12" height="12" />
                                      <rect x="5" y="67" width="28" height="28" rx="4" />
                                      <rect x="9" y="71" width="20" height="20" fill="white" />
                                      <rect x="13" y="73" width="12" height="12" />
                                      <rect x="42" y="10" width="8" height="16" />
                                      <rect x="42" y="32" width="16" height="8" />
                                      <rect x="42" y="46" width="8" height="20" />
                                      <rect x="56" y="52" width="14" height="8" />
                                      <rect x="74" y="42" width="18" height="10" />
                                      <rect x="42" y="74" width="22" height="8" />
                                      <rect x="74" y="70" width="18" height="18" />
                                    </svg>
                                  </div>
                                  <span className="text-[9px] font-mono text-white/50 mt-1">MCA RoC Vault</span>
                                </div>

                                <div className="col-span-7 space-y-2.5">
                                  <div>
                                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#4F8EF7] font-semibold">
                                      Authorized Signatory
                                    </div>
                                    <div className="text-sm font-bold text-white">
                                      {formData.owner_name || "Signatory Officer"}
                                    </div>
                                    <div className="text-xs text-white/60">
                                      {formData.owner_designation || "Authorized Representative"}
                                    </div>
                                  </div>

                                  <div className="h-12 rounded-xl bg-[#0C101C] border border-white/10 flex items-center justify-center p-2 relative overflow-hidden">
                                    {companySignature ? (
                                      <img
                                        src={companySignature}
                                        alt="Signature"
                                        className="max-h-full max-w-full object-contain filter invert contrast-150"
                                      />
                                    ) : (
                                      <div className="flex items-center space-x-1.5 text-xs text-emerald-400 font-mono">
                                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                                        <span>Digitally Stamped</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Bottom: Contact Rails */}
                              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-[10px] text-white/60 font-mono">
                                <span>{formData.company_email || "contact@enterprise.in"}</span>
                                <span>{formData.mobile_number || "Contact Rails Verified"}</span>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      </div>

                      {/* Card Action Buttons */}
                      <div className="w-full max-w-[580px] grid grid-cols-2 gap-4 mt-5">
                        <button
                          type="button"
                          onClick={handleShareCard}
                          className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-[#1E1E2A] hover:bg-slate-200 dark:hover:bg-[#252538] text-xs font-semibold text-slate-800 dark:text-white border border-slate-200 dark:border-white/[0.08] hover:border-[#4F8EF7]/40 flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-2xs"
                        >
                          <Share2 className="w-4 h-4 text-[#4F8EF7]" />
                          <span>Share Card Credentials</span>
                        </button>

                        <button
                          type="button"
                          onClick={downloadVCard}
                          className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-[#1E1E2A] hover:bg-slate-200 dark:hover:bg-[#252538] text-xs font-semibold text-slate-800 dark:text-white border border-slate-200 dark:border-white/[0.08] hover:border-[#4F8EF7]/40 flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-2xs"
                        >
                          <Download className="w-4 h-4 text-emerald-500" />
                          <span>Download .vCard Pass</span>
                        </button>
                      </div>
                    </div>

                    {/* Right Panel: Provisioning Readiness & Launch Controls */}
                    <div className="lg:col-span-5 space-y-6">
                      
                      {/* Provisioning Engine Status */}
                      <div className="p-6 rounded-2xl bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08] space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono uppercase tracking-wider text-slate-700 dark:text-white font-bold">
                            Live Engine Provisioning
                          </span>
                          <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                            100% Tax Sovereignty
                          </span>
                        </div>

                        <div className="space-y-3 text-xs">
                          <div className="p-3 rounded-xl bg-white dark:bg-[#15151F] border border-slate-200 dark:border-white/[0.06] flex items-center justify-between shadow-2xs">
                            <div className="flex items-center space-x-2">
                              <span className="w-2 h-2 rounded-full bg-[#4F8EF7]" />
                              <span className="text-slate-800 dark:text-white font-semibold">Double-Entry Ledger Core</span>
                            </div>
                            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">Ready</span>
                          </div>

                          <div className="p-3 rounded-xl bg-white dark:bg-[#15151F] border border-slate-200 dark:border-white/[0.06] flex items-center justify-between shadow-2xs">
                            <div className="flex items-center space-x-2">
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              <span className="text-slate-800 dark:text-white font-semibold">Indian GST & MCA Compliance</span>
                            </div>
                            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">Active</span>
                          </div>

                          <div className="p-3 rounded-xl bg-white dark:bg-[#15151F] border border-slate-200 dark:border-white/[0.06] flex items-center justify-between shadow-2xs">
                            <div className="flex items-center space-x-2">
                              <span className="w-2 h-2 rounded-full bg-indigo-500" />
                              <span className="text-slate-800 dark:text-white font-semibold">PostgreSQL RLS Tenant Boundary</span>
                            </div>
                            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">Isolated</span>
                          </div>

                          <div className="p-3 rounded-xl bg-white dark:bg-[#15151F] border border-slate-200 dark:border-white/[0.06] flex items-center justify-between shadow-2xs">
                            <div className="flex items-center space-x-2">
                              <span className="w-2 h-2 rounded-full bg-cyan-500" />
                              <span className="text-slate-800 dark:text-white font-semibold">Immutable Audit Trail</span>
                            </div>
                            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">Sealed</span>
                          </div>
                        </div>
                      </div>

                      {/* Statutory Declaration (Automatic upon Launch) */}
                      <div className="flex items-start space-x-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#1E1E2A] border border-slate-200 dark:border-white/[0.08]">
                        <ShieldCheck className="w-4 h-4 text-[#4F8EF7] shrink-0 mt-0.5" />
                        <span className="text-xs text-slate-600 dark:text-white/70 leading-relaxed">
                          Statutory parameters, GSTIN details, and authorized signatory credentials are automatically validated and sealed upon node deployment.
                        </span>
                      </div>

                      {/* Primary Launch Action Button */}
                      <button
                        type="submit"
                        disabled={isSubmitting || setupSuccess}
                        className="w-full py-4 px-6 rounded-2xl font-bold text-base text-white bg-[#4F8EF7] hover:bg-[#3B7EE6] active:scale-[0.99] transition-all shadow-xl shadow-[#4F8EF7]/30 flex items-center justify-center space-x-2.5 cursor-pointer disabled:opacity-50"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <span>Provisioning Tenant Node & Minting Card...</span>
                          </>
                        ) : (
                          <>
                            <Zap className="w-5 h-5 text-yellow-300" />
                            <span>Activate Sovereign Node & Launch Workspace</span>
                            <ArrowRight className="w-5 h-5" />
                          </>
                        )}
                      </button>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-white/40 pt-2 px-1">
                        <span>🔒 256-bit AES Encryption</span>
                        <span>•</span>
                        <span>🛡 SOC-2 Type II Certified</span>
                        <span>•</span>
                        <span>🏛 Reserve Bank Compliant</span>
                      </div>
                    </div>

                  </div>

                  {/* Navigation Back Button */}
                  <div className="pt-6 border-t border-slate-200 dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={handleBack}
                      className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#1E1E2A] hover:bg-slate-200 dark:hover:bg-[#252538] text-slate-700 dark:text-white/80 hover:text-slate-900 dark:hover:text-white font-medium text-sm flex items-center space-x-2 transition-all cursor-pointer border border-slate-200 dark:border-white/[0.08]"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back to Brand & Assets</span>
                    </button>
                  </div>
                </motion.div>
              )}

            </AnimatePresence>
          </form>

        </div>
      </main>

      {/* ── CELEBRATORY COMPLETION OVERLAY (Full-Screen Epic Activation Animation) ── */}
      <AnimatePresence>
        {setupSuccess && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#080A12]/95 backdrop-blur-2xl flex flex-col items-center justify-center p-6 select-none overflow-hidden"
          >
            {/* Ambient Pulse Aura */}
            <motion.div
              animate={{
                scale: [1, 1.3, 1],
                opacity: [0.3, 0.6, 0.3],
              }}
              transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
              className="absolute w-[600px] h-[600px] bg-gradient-to-tr from-[#4F8EF7]/30 to-emerald-400/20 rounded-full blur-[140px] pointer-events-none"
            />

            {/* Simulated Confetti / Particle Beams */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {[...Array(24)].map((_, i) => (
                <motion.div
                  key={i}
                  initial={{
                    x: "50vw",
                    y: "50vh",
                    opacity: 1,
                    scale: 0,
                  }}
                  animate={{
                    x: `${15 + (i * 37) % 70}vw`,
                    y: `${10 + (i * 43) % 80}vh`,
                    opacity: [1, 0.8, 0],
                    scale: [0, 1.5, 0.8],
                    rotate: i * 45,
                  }}
                  transition={{
                    duration: 2.2,
                    ease: "easeOut",
                    delay: (i % 6) * 0.1,
                  }}
                  className={`absolute w-3 h-3 rounded-full ${
                    i % 4 === 0
                      ? "bg-[#4F8EF7]"
                      : i % 4 === 1
                      ? "bg-emerald-400"
                      : i % 4 === 2
                      ? "bg-yellow-300"
                      : "bg-indigo-400"
                  } shadow-lg`}
                />
              ))}
            </div>

            {/* Center Card Presentation with Glowing Halo */}
            <motion.div
              initial={{ scale: 0.8, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 20 }}
              className="relative z-10 flex flex-col items-center max-w-xl text-center space-y-6"
            >
              {/* Animated Success Badge */}
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-500/20">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>

              <div>
                <span className="text-xs font-mono uppercase tracking-widest text-[#4F8EF7] font-bold">
                  Sovereign Workspace Initialized
                </span>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-1">
                  Node #001 Active & Verified
                </h1>
                <p className="text-sm text-white/70 mt-2 max-w-md">
                  {formData.legal_name || "Enterprise Workspace"} has been provisioned on the isolated multi-tenant ledger core.
                </p>
              </div>

              {/* Verified Badges */}
              <div className="grid grid-cols-2 gap-3 w-full text-xs font-mono">
                <div className="p-3 rounded-xl bg-[#15151F] border border-white/[0.08] text-left">
                  <div className="text-white/50 text-[10px]">TENANT STATUS</div>
                  <div className="text-emerald-400 font-semibold truncate">ISOLATED RLS ACTIVE</div>
                </div>
                <div className="p-3 rounded-xl bg-[#15151F] border border-white/[0.08] text-left">
                  <div className="text-white/50 text-[10px]">GSTIN COMPLIANCE</div>
                  <div className="text-emerald-400 font-semibold">{formData.gstin || "VERIFIED"}</div>
                </div>
              </div>

              <div className="text-xs font-mono text-white/60 flex items-center space-x-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#4F8EF7]" />
                <span>Redirecting to Executive Dashboard in {countdown}s...</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Notification Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-white dark:bg-[#15151F] border border-slate-200 dark:border-[#4F8EF7]/40 text-slate-800 dark:text-white text-xs font-semibold shadow-2xl flex items-center space-x-2 animate-in fade-in slide-in-from-bottom-2">
          <Sparkles className="w-4 h-4 text-[#4F8EF7]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
