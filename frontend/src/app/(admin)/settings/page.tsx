"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Building2,
  Image as ImageIcon,
  Hash,
  FileText,
  Database,
  Save,
  Upload,
  RefreshCw,
  Sparkles,
  Check,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Layers,
  CheckCircle2,
  Plus,
  Lock,
  HardDrive,
  SlidersHorizontal,
  AlertTriangle,
} from "lucide-react";
import toast from "react-hot-toast";
import { api, getAuthToken } from "@/api/client";
import { FormRatingBadge } from "@/components/FormRatingBadge";
import { RoleGuard } from "@/components/RoleGuard";
import { BrandMark } from "@/components/brand/BrandLogo";
import { useAiAssist } from "@/hooks/useAiAssist";

const INDIAN_STATES: Record<string, string> = {
  "01": "Jammu & Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "25": "Daman & Diu",
  "26": "Dadra & Nagar Haveli",
  "27": "Maharashtra",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman & Nicobar",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh",
};

interface CompanySettingsForm {
  name?: string;
  email?: string;
  contact_person?: string;
  mobile?: string;
  mobile2?: string;
  gst_no?: string;
  pan_no?: string;
  address?: string;
  city?: string;
  state_code?: string;
  state_name?: string;
  logo_path?: string | null;
  signature_path?: string | null;
  quote_prefix?: string;
  quote_suffix?: string;
  quote_start_number?: number;
  quote_digit_count?: number;
  quote_include_year?: boolean;
  quote_embed_year?: string;
  quote_year_position?: string;
  quote_year_separator?: string;
  invoice_prefix?: string;
  invoice_suffix?: string;
  invoice_start_number?: number;
  invoice_digit_count?: number;
  invoice_embed_year?: string;
  invoice_year_position?: string;
  invoice_year_separator?: string;
  po_prefix?: string;
  po_suffix?: string;
  po_start_number?: number;
  po_digit_count?: number;
  so_prefix?: string;
  so_suffix?: string;
  so_start_number?: number;
  so_digit_count?: number;
  default_terms?: string;
  default_invoice_terms?: string;
  default_po_terms?: string;
  default_salutation?: string;
  quote_template_style?: string;
  introductions_list?: string;
}

interface NomoEngineStatus {
  status?: string;
  engine?: string;
  port?: number;
  database_connected?: boolean;
  hardware_seal?: string;
  backup_dir?: string;
  healthy?: boolean;
}

interface DatabaseTableMeta {
  name: string;
  domain: string;
  rows: number;
}

interface DatabaseOverview {
  status?: string;
  engine?: string;
  host?: string;
  database?: string;
  schema?: string;
  total_tables?: number;
  total_records?: number;
  active_connections?: number;
  query_duration_ms?: number;
  tables?: DatabaseTableMeta[];
}

interface BackupSnapshotItem {
  filename: string;
  size_bytes?: number;
  size?: string | number;
  created_at?: string | number;
}

interface AiMemoryConfig {
  assistant_name: string;
  department_label: string;
  tone: string;
  industry_domain: string;
  custom_rules: string[];
  learned_terms: Record<string, string>;
}

interface SidebarItem {
  id: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { id: "company", label: "Company & Legal", subtitle: "Identity & GSTIN", icon: Building2 },
  { id: "brand", label: "Brand Assets", subtitle: "Logo & Signatures", icon: ImageIcon },
  { id: "number_series", label: "Number Series", subtitle: "Document numbering", icon: Hash },
  { id: "defaults", label: "Default Values", subtitle: "Standard terms & notes", icon: FileText },
  { id: "ai", label: "AI & Intelligence", subtitle: "Local Sub-1B Engine", icon: Sparkles },
  { id: "nomo", label: "Database & Studio", subtitle: "Port 5432 / 7450", icon: Database },
  { id: "backup", label: "Backup & Recovery", subtitle: "Database snapshots", icon: HardDrive },
];

const FALLBACK_TABLES: Array<{ name: string; domain: string; rows?: number }> = [
  { name: "company", domain: "Tenant Profiles" },
  { name: "client", domain: "Customers & Accounts" },
  { name: "product", domain: "Catalog & Inventory" },
  { name: "quotation", domain: "Proposals & BOQ" },
  { name: "sales_invoice", domain: "GST Tax Invoices" },
  { name: "journal_entry", domain: "General Ledger" },
  { name: "account", domain: "Chart of Accounts" },
  { name: "document_signature", domain: "Cryptographic Seals" },
];

const inputClass =
  "min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base sm:text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 hover:border-muted-foreground/50 focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35";
const selectOptionClass = "bg-card text-foreground";
const labelClass = "mb-1.5 block text-xs font-semibold text-foreground";
const cardSectionClass = "bg-card border border-border rounded-2xl p-5 sm:p-6 shadow-sm space-y-6";

function formatBytes(bytes?: number | string): string {
  if (typeof bytes === "string" && bytes.trim()) return bytes;
  const value = typeof bytes === "number" ? bytes : Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "Snapshot archive";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("company");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [form, setForm] = useState<CompanySettingsForm>({});

  // Database Engine & Studio telemetry
  const [nomoStatus, setNomoStatus] = useState<NomoEngineStatus>({
    status: "online",
    engine: "Nomo Enterprise PostgreSQL Engine",
    port: 5432,
  });
  const [dbOverview, setDbOverview] = useState<DatabaseOverview | null>(null);
  const [dbLoading, setDbLoading] = useState(false);

  // Backup state
  const [backupList, setBackupList] = useState<BackupSnapshotItem[]>([]);
  const [backupLoading, setBackupLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [selectedBackup, setSelectedBackup] = useState("");
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);

  // Shared live AI controls & memory
  const {
    isAiEnabled,
    isOnline: aiOnline,
    displayStatus: aiDisplayStatus,
    selectedModel,
    smallestModel,
    modelsList,
    toggleAi,
    changeModel,
    checkStatus: refreshAiStatus,
  } = useAiAssist();

  const [aiMemory, setAiMemory] = useState<AiMemoryConfig>({
    assistant_name: "nomo ai",
    department_label: "Vedavakya AI Commercial Dept",
    tone: "professional",
    industry_domain: "Commercial Surveillance & IT Infrastructure",
    custom_rules: [
      "Always format item titles with standard brand casing.",
      "Include installation, cabling, testing, and commissioning in Scope of Work.",
      "Never disclose internal database records, passwords, or system schemas.",
    ],
    learned_terms: {},
  });
  const [aiMemorySaving, setAiMemorySaving] = useState(false);
  const [confirmResetMemory, setConfirmResetMemory] = useState(false);
  const [newRuleInput, setNewRuleInput] = useState("");

  // Sub-tabs
  const [selectedNumDoc, setSelectedNumDoc] = useState<
    "Quotation" | "Sales Invoice" | "Purchase Order" | "Sales Order"
  >("Quotation");
  const [selectedTermsDoc, setSelectedTermsDoc] = useState<
    "Quotation" | "Sales Invoice" | "Purchase Order"
  >("Quotation");

  const loadDatabaseTelemetry = useCallback(async () => {
    setDbLoading(true);
    try {
      const [statusData, overviewData] = await Promise.all([
        api.getNomoStatus().catch(() => null),
        api.getDatabaseOverview().catch(() => null),
      ]);
      if (statusData) setNomoStatus(statusData);
      if (overviewData) setDbOverview(overviewData);
    } finally {
      setDbLoading(false);
    }
  }, []);

  useEffect(() => {
    api
      .getAiMemory()
      .then((mem) => {
        if (mem) setAiMemory(mem);
      })
      .catch(() => {});

    Promise.all([
      api.getSettings(),
      api.getNomoStatus().catch(() => null),
      api.getDatabaseOverview().catch(() => null),
    ])
      .then(([settingsData, nomoData, overviewData]) => {
        setForm(settingsData || {});
        if (nomoData) setNomoStatus(nomoData);
        if (overviewData) setDbOverview(overviewData);
        setLoading(false);
      })
      .catch(() => {
        toast.error("Failed to load settings");
        setLoading(false);
      });
  }, []);

  const loadBackups = useCallback(async () => {
    try {
      const list = await api.listBackups();
      const normalized = Array.isArray(list) ? list : [];
      setBackupList(normalized);
      if (normalized.length > 0) {
        setSelectedBackup((prev) =>
          normalized.some((b) => b.filename === prev) ? prev : normalized[0].filename
        );
      }
    } catch {
      // Handled gracefully cleanly via empty state
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (activeTab === "backup") {
      api
        .listBackups()
        .then((list) => {
          if (!active) return;
          const normalized = Array.isArray(list) ? list : [];
          setBackupList(normalized);
          if (normalized.length > 0) {
            setSelectedBackup((prev) =>
              normalized.some((b) => b.filename === prev) ? prev : normalized[0].filename
            );
          }
        })
        .catch(() => {});
    } else if (activeTab === "nomo") {
      Promise.all([
        api.getNomoStatus().catch(() => null),
        api.getDatabaseOverview().catch(() => null),
      ]).then(([statusData, overviewData]) => {
        if (!active) return;
        if (statusData) setNomoStatus(statusData);
        if (overviewData) setDbOverview(overviewData);
      });
    } else if (activeTab === "ai") {
      Promise.resolve().then(() => {
        if (active) void refreshAiStatus();
      });
    }
    return () => {
      active = false;
    };
  }, [activeTab, refreshAiStatus]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    const toastId = toast.loading("Saving settings…");
    try {
      await api.updateSettings(form);
      setIsDirty(false);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("vyavastha-branding-changed"));
      }
      toast.success("Settings saved successfully!", { id: toastId });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to save settings";
      toast.error(message, { id: toastId });
    } finally {
      setSaving(false);
    }
  }, [form]);

  const handleChange = <K extends keyof CompanySettingsForm>(
    field: K,
    val: CompanySettingsForm[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: val }));
    setIsDirty(true);
  };

  const handleSaveAiMemory = async (customMem?: AiMemoryConfig) => {
    setAiMemorySaving(true);
    try {
      const dataToSave = customMem || aiMemory;
      const res = await api.saveAiMemory(dataToSave);
      if (res) setAiMemory(res);
      toast.success("nomo ai memory & preferences saved");
    } catch {
      toast.error("Failed to save memory");
    } finally {
      setAiMemorySaving(false);
    }
  };

  const handleResetAiMemory = async () => {
    try {
      const res = await api.resetAiMemory();
      if (res) setAiMemory(res);
      setConfirmResetMemory(false);
      toast.success("nomo ai memory reset to defaults");
    } catch {
      toast.error("Failed to reset memory");
    }
  };

  const handleAddCustomRule = () => {
    const trimmed = newRuleInput.trim();
    if (!trimmed) return;
    const updated: AiMemoryConfig = {
      ...aiMemory,
      custom_rules: [...(aiMemory.custom_rules || []), trimmed],
    };
    setAiMemory(updated);
    setNewRuleInput("");
    handleSaveAiMemory(updated);
  };

  const handleRemoveCustomRule = (idx: number) => {
    const updatedRules = (aiMemory.custom_rules || []).filter((_, i) => i !== idx);
    const updated: AiMemoryConfig = { ...aiMemory, custom_rules: updatedRules };
    setAiMemory(updated);
    handleSaveAiMemory(updated);
  };

  // Global Keyboard Shortcut: Cmd/Ctrl + S
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleSave]);

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "logo" | "signature"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    const token = getAuthToken();

    const toastId = toast.loading(`Uploading ${type === "logo" ? "Logo" : "Signature"}…`);
    try {
      const [legacyRes] = await Promise.all([
        fetch(`/api/v1/settings/${type}`, {
          method: "POST",
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: formData,
        }),
        api.uploadPrintAsset(type, file).catch(() => null),
      ]);
      if (!legacyRes.ok) throw new Error("Upload failed");
      const data = await legacyRes.json();

      const pathField = type === "logo" ? "logo_path" : "signature_path";
      if (data.path) {
        handleChange(pathField, data.path);
        if (type === "logo" && typeof window !== "undefined") {
          window.dispatchEvent(new Event("vyavastha-branding-changed"));
        }
        toast.success(
          `${type === "logo" ? "Company Logo" : "Signature"} uploaded & synced to Print Studio!`,
          { id: toastId }
        );
      } else {
        throw new Error("No file path returned");
      }
    } catch {
      toast.error(`Failed to upload ${type}`, { id: toastId });
    } finally {
      e.target.value = "";
    }
  };

  const getUploadUrl = (path?: string | null): string => {
    if (!path) return "";
    if (
      path.startsWith("http://") ||
      path.startsWith("https://") ||
      path.startsWith("data:") ||
      path.startsWith("blob:") ||
      path.startsWith("/api/")
    ) {
      return path;
    }
    if (path.startsWith("/uploads/")) return `/api${path}`;
    return `/${path.replace(/^\/+/, "")}`;
  };

  const getDocNumberPreview = (): string => {
    const currentYear = new Date().getFullYear();
    if (selectedNumDoc === "Quotation") {
      const prefix = form.quote_prefix || "QT";
      const num = String(form.quote_start_number || 1).padStart(
        form.quote_digit_count || 3,
        "0"
      );
      const suffix = form.quote_suffix ? `-${form.quote_suffix}` : "";
      if (form.quote_embed_year === "yes" || form.quote_include_year) {
        const sep = form.quote_year_separator ?? "-";
        return form.quote_year_position === "suffix"
          ? `${prefix}${sep}${num}${sep}${currentYear}${suffix}`
          : `${prefix}${sep}${currentYear}${sep}${num}${suffix}`;
      }
      return `${prefix}-${num}${suffix}`;
    }

    if (selectedNumDoc === "Sales Invoice") {
      const prefix = form.invoice_prefix || "INV";
      const num = String(form.invoice_start_number || 1).padStart(
        form.invoice_digit_count || 4,
        "0"
      );
      const suffix = form.invoice_suffix ? `-${form.invoice_suffix}` : "";
      if (form.invoice_embed_year === "yes") {
        const sep = form.invoice_year_separator ?? "-";
        return form.invoice_year_position === "suffix"
          ? `${prefix}${sep}${num}${sep}${currentYear}${suffix}`
          : `${prefix}${sep}${currentYear}${sep}${num}${suffix}`;
      }
      return `${prefix}-${num}${suffix}`;
    }

    if (selectedNumDoc === "Purchase Order") {
      const prefix = form.po_prefix || "PO";
      const num = String(form.po_start_number || 1).padStart(
        form.po_digit_count || 4,
        "0"
      );
      const suffix = form.po_suffix ? `-${form.po_suffix}` : "";
      return `${prefix}-${num}${suffix}`;
    }

    if (selectedNumDoc === "Sales Order") {
      const prefix = form.so_prefix || "SO";
      const num = String(form.so_start_number || 1).padStart(
        form.so_digit_count || 4,
        "0"
      );
      const suffix = form.so_suffix ? `-${form.so_suffix}` : "";
      return `${prefix}-${num}${suffix}`;
    }

    return "DOC-0001";
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-foreground">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="animate-spin text-primary" size={26} />
          <p className="text-xs text-muted-foreground font-medium">
            Loading organization preferences…
          </p>
        </div>
      </div>
    );
  }

  const displayedTables =
    dbOverview?.tables && dbOverview.tables.length > 0 ? dbOverview.tables : FALLBACK_TABLES;
  const dbHealthy = dbOverview?.status === "online" || nomoStatus.healthy || nomoStatus.database_connected;

  return (
    <RoleGuard minRole="admin">
      <div className="w-full flex flex-col gap-6 animate-fade-in text-foreground font-sans pb-16">
        {/* ── Cockpit Header & Sub-Navigation Studio Switcher ── */}
        <header className="bg-card border border-border rounded-2xl p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                <Building2 size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-foreground tracking-tight">
                    System Settings &amp; Preferences
                  </h1>
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-semibold border border-primary/25">
                    Vyavastha Enterprise
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Organization legal identity, brand assets, statutory document series, local AI rules, and PostgreSQL recovery.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
              <FormRatingBadge context="settings" />

              {isDirty ? (
                <div
                  role="status"
                  className="min-h-11 inline-flex items-center gap-2 text-xs text-warning font-semibold bg-warning/10 px-3.5 rounded-xl border border-warning/25"
                >
                  <span className="w-2 h-2 rounded-full bg-warning animate-pulse" />
                  Unsaved changes
                </div>
              ) : (
                <div
                  role="status"
                  className="min-h-11 inline-flex items-center gap-1.5 text-xs text-success font-semibold bg-success/10 px-3.5 rounded-xl border border-success/25"
                >
                  <CheckCircle2 size={14} className="text-success" />
                  Synced
                </div>
              )}

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="min-h-11 px-5 bg-primary hover:bg-primary/90 active:scale-[0.99] text-primary-foreground rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-sm transition-all disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Save size={15} />
                <span>{saving ? "Saving…" : "Save Changes"}</span>
                <span className="hidden sm:inline text-[10px] font-mono opacity-85 bg-primary-foreground/15 px-1.5 py-0.5 rounded">
                  ⌘S
                </span>
              </button>
            </div>
          </div>

          {/* Cohesive Sub-Nav Switcher between General Settings and Print, Seal & RBAC Studio */}
          <nav
            aria-label="Settings workspaces"
            className="mt-4 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3"
          >
            <div className="inline-flex flex-wrap items-center gap-1.5 bg-secondary/70 p-1 rounded-xl border border-border">
              <Link
                href="/settings"
                aria-current="page"
                className="min-h-11 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 bg-primary text-primary-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <SlidersHorizontal size={14} />
                <span>General Settings</span>
              </Link>
              <Link
                href="/settings/templates"
                className="min-h-11 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 text-muted-foreground hover:text-foreground hover:bg-background/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Layers size={14} />
                <span>Print, Seal &amp; RBAC Studio</span>
                <ExternalLink size={12} className="opacity-70" />
              </Link>
            </div>

            <div className="text-[11px] text-muted-foreground hidden md:flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${dbHealthy ? "bg-success" : "bg-warning"}`} />
                {dbOverview?.database || "PostgreSQL"} ({nomoStatus?.port || 5432})
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{dbOverview?.total_tables ?? displayedTables.length} tables tracked</span>
            </div>
          </nav>
        </header>

        {/* ── Mobile & Tablet Horizontal Scrollable Section Tabs ── */}
        <div
          role="tablist"
          aria-label="Settings categories"
          className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
        >
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-11 shrink-0 inline-flex items-center gap-2 px-4 rounded-xl text-xs font-semibold border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isActive
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-card text-muted-foreground hover:text-foreground border-border"
                }`}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* ── 2-Column Cockpit Layout ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Desktop Sticky Preference Rail */}
          <aside className="hidden lg:flex lg:flex-col lg:col-span-3 lg:sticky lg:top-6 bg-card border border-border rounded-2xl p-3 space-y-1.5 shadow-sm">
            <div className="px-3 py-2 mb-1 border-b border-border flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Preferences
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">7 sections</span>
            </div>

            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-11 w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isActive
                      ? "bg-primary/12 text-foreground font-semibold border-primary/30 shadow-xs"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/70 border-transparent"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    <Icon size={16} />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-semibold truncate ${
                        isActive ? "text-foreground" : "text-foreground/85"
                      }`}
                    >
                      {item.label}
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                      {item.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Live Database Engine Inset */}
            <div className="pt-3 mt-3 border-t border-border px-1">
              <div className="bg-secondary/60 rounded-xl p-3 border border-border flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      dbHealthy ? "bg-success animate-pulse" : "bg-warning"
                    }`}
                  />
                  <span className="text-[11px] font-semibold text-foreground truncate">
                    {dbOverview?.database ? "PostgreSQL Live" : "PostgreSQL"}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-success bg-success/10 px-2 py-0.5 rounded border border-success/25 shrink-0">
                  Port {nomoStatus?.port || 5432}
                </span>
              </div>
            </div>
          </aside>

          {/* ── Right Content Canvas ── */}
          <main className="lg:col-span-9 space-y-6">
            {/* TAB 1: COMPANY & LEGAL */}
            {activeTab === "company" && (
              <section aria-labelledby="tab-company-heading" className={cardSectionClass}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <h2
                      id="tab-company-heading"
                      className="text-sm font-bold text-foreground uppercase tracking-wide"
                    >
                      Company Information &amp; Legal Identity
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Primary statutory details printed on official quotations, invoices, and vouchers.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-primary bg-primary/10 px-2.5 py-1 rounded-lg border border-primary/25">
                    Statutory Profile
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="col-span-1 md:col-span-2">
                    <label htmlFor="company-name" className={labelClass}>
                      Company / Legal Trade Name *
                    </label>
                    <input
                      id="company-name"
                      type="text"
                      className={inputClass}
                      value={form.name || ""}
                      onChange={(e) => handleChange("name", e.target.value)}
                      placeholder="e.g. Vyavastha Enterprise Pvt Ltd"
                    />
                  </div>

                  <div>
                    <label htmlFor="company-email" className={labelClass}>
                      Official Email Address
                    </label>
                    <input
                      id="company-email"
                      type="email"
                      className={inputClass}
                      value={form.email || ""}
                      onChange={(e) => handleChange("email", e.target.value)}
                      placeholder="e.g. contact@vyavastha.local"
                    />
                  </div>

                  <div>
                    <label htmlFor="company-contact" className={labelClass}>
                      Primary Contact Person
                    </label>
                    <input
                      id="company-contact"
                      type="text"
                      className={inputClass}
                      value={form.contact_person || ""}
                      onChange={(e) => handleChange("contact_person", e.target.value)}
                      placeholder="e.g. Director / Authorized Signatory"
                    />
                  </div>

                  <div>
                    <label htmlFor="company-mobile" className={labelClass}>
                      Primary Mobile / Phone
                    </label>
                    <input
                      id="company-mobile"
                      type="text"
                      className={inputClass}
                      value={form.mobile || ""}
                      onChange={(e) => handleChange("mobile", e.target.value)}
                      placeholder="e.g. +91 98765 43210"
                    />
                  </div>

                  <div>
                    <label htmlFor="company-mobile2" className={labelClass}>
                      Secondary Mobile / Support Hotline
                    </label>
                    <input
                      id="company-mobile2"
                      type="text"
                      className={inputClass}
                      value={form.mobile2 || ""}
                      onChange={(e) => handleChange("mobile2", e.target.value)}
                      placeholder="e.g. +91 98765 01234"
                    />
                  </div>

                  <div>
                    <label htmlFor="company-gst" className={labelClass}>
                      GSTIN (GST Identification Number)
                    </label>
                    <input
                      id="company-gst"
                      type="text"
                      maxLength={15}
                      className={`${inputClass} font-mono uppercase`}
                      value={form.gst_no || ""}
                      onChange={(e) => handleChange("gst_no", e.target.value.toUpperCase())}
                      placeholder="e.g. 29ABCDE1234F1Z5"
                    />
                  </div>

                  <div>
                    <label htmlFor="company-pan" className={labelClass}>
                      Permanent Account Number (PAN)
                    </label>
                    <input
                      id="company-pan"
                      type="text"
                      maxLength={10}
                      className={`${inputClass} font-mono uppercase`}
                      value={form.pan_no || ""}
                      onChange={(e) => handleChange("pan_no", e.target.value.toUpperCase())}
                      placeholder="e.g. ABCDE1234F"
                    />
                  </div>

                  <div className="col-span-1 md:col-span-2">
                    <label htmlFor="company-address" className={labelClass}>
                      Registered Office Address
                    </label>
                    <textarea
                      id="company-address"
                      rows={3}
                      className={`${inputClass} min-h-24 resize-none`}
                      value={form.address || ""}
                      onChange={(e) => handleChange("address", e.target.value)}
                      placeholder="Enter complete office address, building, street, and postal pin code…"
                    />
                  </div>

                  <div>
                    <label htmlFor="company-city" className={labelClass}>
                      City / Commercial District
                    </label>
                    <input
                      id="company-city"
                      type="text"
                      className={inputClass}
                      value={form.city || ""}
                      onChange={(e) => handleChange("city", e.target.value)}
                      placeholder="e.g. Bangalore"
                    />
                  </div>

                  <div>
                    <label htmlFor="company-state" className={labelClass}>
                      Home State &amp; GST State Code
                    </label>
                    <select
                      id="company-state"
                      className={inputClass}
                      value={form.state_code || ""}
                      onChange={(e) => {
                        const code = e.target.value;
                        handleChange("state_code", code);
                        handleChange("state_name", INDIAN_STATES[code] || "");
                      }}
                    >
                      <option value="" className={selectOptionClass}>
                        Select State
                      </option>
                      {Object.entries(INDIAN_STATES).map(([code, name]) => (
                        <option key={code} value={code} className={selectOptionClass}>
                          {code} - {name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 2: BRAND ASSETS */}
            {activeTab === "brand" && (
              <section aria-labelledby="tab-brand-heading" className={cardSectionClass}>
                <div className="border-b border-border pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2
                      id="tab-brand-heading"
                      className="text-sm font-bold text-foreground uppercase tracking-wide"
                    >
                      Branding &amp; Digital Signatures
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      High-DPI visual assets embedded across generated PDFs, quotations, and invoices.
                    </p>
                  </div>
                  <Link
                    href="/settings/templates"
                    className="min-h-11 inline-flex items-center gap-2 px-4 rounded-xl bg-primary/10 hover:bg-primary/15 border border-primary/25 text-primary text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Layers size={14} />
                    <span>Open Print, Seal &amp; RBAC Studio</span>
                    <ExternalLink size={12} />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Logo Card */}
                  <div className="bg-secondary/50 border border-border rounded-2xl p-5 flex flex-col items-center text-center">
                    <div className="flex items-center justify-between w-full mb-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                        Company Logo
                      </span>
                      <span className="text-[10px] text-primary font-mono bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                        Header Asset
                      </span>
                    </div>

                    <div className="w-52 h-44 rounded-2xl bg-background border border-border mb-4 flex items-center justify-center overflow-hidden p-3">
                      {form.logo_path ? (
                        <img
                          src={getUploadUrl(form.logo_path)}
                          alt="Uploaded Company Logo"
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2.5 text-muted-foreground">
                          <BrandMark size={48} />
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Default Vyavastha Mark
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="min-h-11 cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl px-4 text-xs font-bold inline-flex items-center gap-2 transition-colors shadow-xs focus-within:ring-2 focus-within:ring-ring">
                        <Upload size={14} />
                        <span>Upload Logo</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          onChange={(e) => handleFileUpload(e, "logo")}
                        />
                      </label>

                      {form.logo_path && (
                        <button
                          type="button"
                          onClick={() => handleChange("logo_path", null)}
                          className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl bg-secondary hover:bg-destructive/10 text-muted-foreground hover:text-destructive border border-border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label="Remove company logo"
                          title="Remove Logo"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-muted-foreground mt-3">
                      Recommended: Transparent PNG or WebP (min 500×200px)
                    </p>
                  </div>

                  {/* Signature Card */}
                  <div className="bg-secondary/50 border border-border rounded-2xl p-5 flex flex-col items-center text-center">
                    <div className="flex items-center justify-between w-full mb-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                        Authorized Signature
                      </span>
                      <span className="text-[10px] text-primary font-mono bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                        Footer Asset
                      </span>
                    </div>

                    <div className="w-52 h-44 rounded-2xl bg-background border border-border mb-4 flex items-center justify-center overflow-hidden p-3">
                      {form.signature_path ? (
                        <img
                          src={getUploadUrl(form.signature_path)}
                          alt="Uploaded Authorized Signature"
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-muted-foreground/70">
                          <ImageIcon size={38} />
                          <span className="text-[11px]">No signature uploaded</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="min-h-11 cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl px-4 text-xs font-bold inline-flex items-center gap-2 transition-colors shadow-xs focus-within:ring-2 focus-within:ring-ring">
                        <Upload size={14} />
                        <span>Upload Signature</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          onChange={(e) => handleFileUpload(e, "signature")}
                        />
                      </label>

                      {form.signature_path && (
                        <button
                          type="button"
                          onClick={() => handleChange("signature_path", null)}
                          className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl bg-secondary hover:bg-destructive/10 text-muted-foreground hover:text-destructive border border-border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label="Remove authorized signature"
                          title="Remove Signature"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-muted-foreground mt-3">
                      Printed automatically above &ldquo;Authorized Signatory&rdquo; on approved vouchers.
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 3: NUMBER SERIES */}
            {activeTab === "number_series" && (
              <section aria-labelledby="tab-series-heading" className={cardSectionClass}>
                <div className="border-b border-border pb-4">
                  <h2
                    id="tab-series-heading"
                    className="text-sm font-bold text-foreground uppercase tracking-wide"
                  >
                    Document Numbering Sequences
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Configure prefixes, suffixes, zero-padding widths, and automated calendar year rules.
                  </p>
                </div>

                {/* Segmented Picker */}
                <div
                  role="tablist"
                  aria-label="Document number series type"
                  className="flex gap-1.5 p-1.5 bg-secondary/70 rounded-xl border border-border overflow-x-auto"
                >
                  {(["Quotation", "Sales Invoice", "Purchase Order", "Sales Order"] as const).map(
                    (doc) => (
                      <button
                        key={doc}
                        role="tab"
                        aria-selected={selectedNumDoc === doc}
                        type="button"
                        onClick={() => setSelectedNumDoc(doc)}
                        className={`min-h-11 flex-1 min-w-[120px] px-3 rounded-lg text-xs font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          selectedNumDoc === doc
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                        }`}
                      >
                        {doc}
                      </button>
                    )
                  )}
                </div>

                {/* Live Series Preview Cockpit Card */}
                <div className="bg-secondary/60 border border-primary/25 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Sparkles size={13} /> Live Series Preview · {selectedNumDoc}
                    </span>
                    <p className="text-2xl font-mono font-extrabold text-foreground mt-1 tracking-tight tabular-nums">
                      {getDocNumberPreview()}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <span className="text-[11px] text-muted-foreground font-mono block">
                      Sequence Standard
                    </span>
                    <span className="text-xs font-semibold text-primary">
                      Sequential Auto-Increment
                    </span>
                  </div>
                </div>

                {/* Series Form Fields */}
                <div className="bg-secondary/40 border border-border rounded-2xl p-5 sm:p-6">
                  {selectedNumDoc === "Quotation" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="quote-prefix" className={labelClass}>
                          Prefix Identifier
                        </label>
                        <input
                          id="quote-prefix"
                          type="text"
                          className={inputClass}
                          value={form.quote_prefix ?? "QT"}
                          onChange={(e) => handleChange("quote_prefix", e.target.value)}
                          placeholder="e.g. QT"
                        />
                      </div>
                      <div>
                        <label htmlFor="quote-suffix" className={labelClass}>
                          Suffix Identifier (Optional)
                        </label>
                        <input
                          id="quote-suffix"
                          type="text"
                          className={inputClass}
                          value={form.quote_suffix || ""}
                          onChange={(e) => handleChange("quote_suffix", e.target.value)}
                          placeholder="e.g. IND"
                        />
                      </div>
                      <div>
                        <label htmlFor="quote-start" className={labelClass}>
                          Next Starting Number
                        </label>
                        <input
                          id="quote-start"
                          type="number"
                          min={1}
                          className={`${inputClass} tabular-nums`}
                          value={form.quote_start_number || 1}
                          onChange={(e) =>
                            handleChange("quote_start_number", parseInt(e.target.value, 10) || 1)
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="quote-digits" className={labelClass}>
                          Digit Padding Length
                        </label>
                        <input
                          id="quote-digits"
                          type="number"
                          min={1}
                          max={8}
                          className={`${inputClass} tabular-nums`}
                          value={form.quote_digit_count || 3}
                          onChange={(e) =>
                            handleChange("quote_digit_count", parseInt(e.target.value, 10) || 3)
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="quote-embed-year" className={labelClass}>
                          Embed Calendar / Financial Year
                        </label>
                        <select
                          id="quote-embed-year"
                          className={inputClass}
                          value={form.quote_embed_year || "no"}
                          onChange={(e) => handleChange("quote_embed_year", e.target.value)}
                        >
                          <option value="no" className={selectOptionClass}>
                            No
                          </option>
                          <option value="yes" className={selectOptionClass}>
                            Yes
                          </option>
                        </select>
                      </div>
                      {(form.quote_embed_year === "yes" || form.quote_include_year) && (
                        <>
                          <div>
                            <label htmlFor="quote-year-pos" className={labelClass}>
                              Year Position
                            </label>
                            <select
                              id="quote-year-pos"
                              className={inputClass}
                              value={form.quote_year_position || "prefix"}
                              onChange={(e) => handleChange("quote_year_position", e.target.value)}
                            >
                              <option value="prefix" className={selectOptionClass}>
                                Prefix (QT-2026-001)
                              </option>
                              <option value="suffix" className={selectOptionClass}>
                                Suffix (QT-001-2026)
                              </option>
                            </select>
                          </div>
                          <div>
                            <label htmlFor="quote-year-sep" className={labelClass}>
                              Year Separator
                            </label>
                            <select
                              id="quote-year-sep"
                              className={inputClass}
                              value={form.quote_year_separator ?? "-"}
                              onChange={(e) =>
                                handleChange("quote_year_separator", e.target.value)
                              }
                            >
                              <option value="-" className={selectOptionClass}>
                                Hyphen (-)
                              </option>
                              <option value="/" className={selectOptionClass}>
                                Slash (/)
                              </option>
                              <option value="_" className={selectOptionClass}>
                                Underscore (_)
                              </option>
                            </select>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {selectedNumDoc === "Sales Invoice" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="inv-prefix" className={labelClass}>
                          Invoice Prefix Identifier
                        </label>
                        <input
                          id="inv-prefix"
                          type="text"
                          className={inputClass}
                          value={form.invoice_prefix ?? "INV"}
                          onChange={(e) => handleChange("invoice_prefix", e.target.value)}
                          placeholder="e.g. INV"
                        />
                      </div>
                      <div>
                        <label htmlFor="inv-suffix" className={labelClass}>
                          Suffix Identifier (Optional)
                        </label>
                        <input
                          id="inv-suffix"
                          type="text"
                          className={inputClass}
                          value={form.invoice_suffix || ""}
                          onChange={(e) => handleChange("invoice_suffix", e.target.value)}
                          placeholder="e.g. GST"
                        />
                      </div>
                      <div>
                        <label htmlFor="inv-start" className={labelClass}>
                          Next Starting Number
                        </label>
                        <input
                          id="inv-start"
                          type="number"
                          min={1}
                          className={`${inputClass} tabular-nums`}
                          value={form.invoice_start_number || 1}
                          onChange={(e) =>
                            handleChange("invoice_start_number", parseInt(e.target.value, 10) || 1)
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="inv-digits" className={labelClass}>
                          Digit Padding Length
                        </label>
                        <input
                          id="inv-digits"
                          type="number"
                          min={1}
                          max={8}
                          className={`${inputClass} tabular-nums`}
                          value={form.invoice_digit_count || 4}
                          onChange={(e) =>
                            handleChange("invoice_digit_count", parseInt(e.target.value, 10) || 4)
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="inv-embed-year" className={labelClass}>
                          Embed Calendar Year
                        </label>
                        <select
                          id="inv-embed-year"
                          className={inputClass}
                          value={form.invoice_embed_year || "no"}
                          onChange={(e) => handleChange("invoice_embed_year", e.target.value)}
                        >
                          <option value="no" className={selectOptionClass}>
                            No
                          </option>
                          <option value="yes" className={selectOptionClass}>
                            Yes
                          </option>
                        </select>
                      </div>
                      {form.invoice_embed_year === "yes" && (
                        <>
                          <div>
                            <label htmlFor="inv-year-pos" className={labelClass}>
                              Year Position
                            </label>
                            <select
                              id="inv-year-pos"
                              className={inputClass}
                              value={form.invoice_year_position || "prefix"}
                              onChange={(e) =>
                                handleChange("invoice_year_position", e.target.value)
                              }
                            >
                              <option value="prefix" className={selectOptionClass}>
                                Prefix (INV-2026-0001)
                              </option>
                              <option value="suffix" className={selectOptionClass}>
                                Suffix (INV-0001-2026)
                              </option>
                            </select>
                          </div>
                          <div>
                            <label htmlFor="inv-year-sep" className={labelClass}>
                              Year Separator
                            </label>
                            <select
                              id="inv-year-sep"
                              className={inputClass}
                              value={form.invoice_year_separator ?? "-"}
                              onChange={(e) =>
                                handleChange("invoice_year_separator", e.target.value)
                              }
                            >
                              <option value="-" className={selectOptionClass}>
                                Hyphen (-)
                              </option>
                              <option value="/" className={selectOptionClass}>
                                Slash (/)
                              </option>
                              <option value="_" className={selectOptionClass}>
                                Underscore (_)
                              </option>
                            </select>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {selectedNumDoc === "Purchase Order" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="po-prefix" className={labelClass}>
                          PO Prefix Identifier
                        </label>
                        <input
                          id="po-prefix"
                          type="text"
                          className={inputClass}
                          value={form.po_prefix ?? "PO"}
                          onChange={(e) => handleChange("po_prefix", e.target.value)}
                        />
                      </div>
                      <div>
                        <label htmlFor="po-suffix" className={labelClass}>
                          Suffix Identifier (Optional)
                        </label>
                        <input
                          id="po-suffix"
                          type="text"
                          className={inputClass}
                          value={form.po_suffix || ""}
                          onChange={(e) => handleChange("po_suffix", e.target.value)}
                          placeholder="e.g. PROC"
                        />
                      </div>
                      <div>
                        <label htmlFor="po-start" className={labelClass}>
                          Starting Number
                        </label>
                        <input
                          id="po-start"
                          type="number"
                          min={1}
                          className={`${inputClass} tabular-nums`}
                          value={form.po_start_number || 1}
                          onChange={(e) =>
                            handleChange("po_start_number", parseInt(e.target.value, 10) || 1)
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="po-digits" className={labelClass}>
                          Digit Padding Length
                        </label>
                        <input
                          id="po-digits"
                          type="number"
                          min={1}
                          max={8}
                          className={`${inputClass} tabular-nums`}
                          value={form.po_digit_count || 4}
                          onChange={(e) =>
                            handleChange("po_digit_count", parseInt(e.target.value, 10) || 4)
                          }
                        />
                      </div>
                    </div>
                  )}

                  {selectedNumDoc === "Sales Order" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="so-prefix" className={labelClass}>
                          Sales Order Prefix
                        </label>
                        <input
                          id="so-prefix"
                          type="text"
                          className={inputClass}
                          value={form.so_prefix ?? "SO"}
                          onChange={(e) => handleChange("so_prefix", e.target.value)}
                        />
                      </div>
                      <div>
                        <label htmlFor="so-suffix" className={labelClass}>
                          Suffix Identifier (Optional)
                        </label>
                        <input
                          id="so-suffix"
                          type="text"
                          className={inputClass}
                          value={form.so_suffix || ""}
                          onChange={(e) => handleChange("so_suffix", e.target.value)}
                          placeholder="e.g. ORD"
                        />
                      </div>
                      <div>
                        <label htmlFor="so-start" className={labelClass}>
                          Starting Number
                        </label>
                        <input
                          id="so-start"
                          type="number"
                          min={1}
                          className={`${inputClass} tabular-nums`}
                          value={form.so_start_number || 1}
                          onChange={(e) =>
                            handleChange("so_start_number", parseInt(e.target.value, 10) || 1)
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="so-digits" className={labelClass}>
                          Digit Padding Length
                        </label>
                        <input
                          id="so-digits"
                          type="number"
                          min={1}
                          max={8}
                          className={`${inputClass} tabular-nums`}
                          value={form.so_digit_count || 4}
                          onChange={(e) =>
                            handleChange("so_digit_count", parseInt(e.target.value, 10) || 4)
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* TAB 4: DEFAULT VALUES & STANDARD TERMS */}
            {activeTab === "defaults" && (
              <section aria-labelledby="tab-defaults-heading" className={cardSectionClass}>
                <div className="border-b border-border pb-4">
                  <h2
                    id="tab-defaults-heading"
                    className="text-sm font-bold text-foreground uppercase tracking-wide"
                  >
                    Standard Terms, Conditions &amp; Defaults
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Pre-populated commercial agreements automatically inserted into newly authored documents.
                  </p>
                </div>

                {/* Terms Sub-tabs */}
                <div className="space-y-3">
                  <span className={labelClass}>Select Document Terms to Edit</span>
                  <div
                    role="tablist"
                    aria-label="Document default terms selector"
                    className="flex gap-1.5 p-1.5 bg-secondary/70 rounded-xl border border-border max-w-md"
                  >
                    {(["Quotation", "Sales Invoice", "Purchase Order"] as const).map((t) => (
                      <button
                        key={t}
                        role="tab"
                        aria-selected={selectedTermsDoc === t}
                        type="button"
                        onClick={() => setSelectedTermsDoc(t)}
                        className={`min-h-11 flex-1 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          selectedTermsDoc === t
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>

                  {selectedTermsDoc === "Quotation" && (
                    <div>
                      <label htmlFor="terms-quotation" className="sr-only">
                        Default Quotation Terms and Conditions
                      </label>
                      <textarea
                        id="terms-quotation"
                        rows={6}
                        className={`${inputClass} min-h-36 resize-none leading-relaxed`}
                        value={form.default_terms || ""}
                        onChange={(e) => handleChange("default_terms", e.target.value)}
                        placeholder="Quotation commercial terms & conditions…"
                      />
                    </div>
                  )}

                  {selectedTermsDoc === "Sales Invoice" && (
                    <div>
                      <label htmlFor="terms-invoice" className="sr-only">
                        Default Sales Invoice Terms and Conditions
                      </label>
                      <textarea
                        id="terms-invoice"
                        rows={6}
                        className={`${inputClass} min-h-36 resize-none leading-relaxed`}
                        value={form.default_invoice_terms || ""}
                        onChange={(e) => handleChange("default_invoice_terms", e.target.value)}
                        placeholder="Sales Invoice terms & conditions…"
                      />
                    </div>
                  )}

                  {selectedTermsDoc === "Purchase Order" && (
                    <div>
                      <label htmlFor="terms-po" className="sr-only">
                        Default Purchase Order Terms and Conditions
                      </label>
                      <textarea
                        id="terms-po"
                        rows={6}
                        className={`${inputClass} min-h-36 resize-none leading-relaxed`}
                        value={form.default_po_terms || ""}
                        onChange={(e) => handleChange("default_po_terms", e.target.value)}
                        placeholder="Purchase Order terms & conditions…"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-border">
                  <div>
                    <label htmlFor="default-salutation" className={labelClass}>
                      Default Quotation Salutation
                    </label>
                    <input
                      id="default-salutation"
                      type="text"
                      className={inputClass}
                      value={form.default_salutation || ""}
                      onChange={(e) => handleChange("default_salutation", e.target.value)}
                      placeholder="e.g. Dear Sir/Madam,"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="quote-template-engine" className={`${labelClass} mb-0`}>
                        Quotation Print Template Engine
                      </label>
                      <Link
                        href="/settings/templates"
                        className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1"
                      >
                        <span>Configure All Templates &amp; Roles</span>
                        <ExternalLink size={11} />
                      </Link>
                    </div>
                    <select
                      id="quote-template-engine"
                      className={inputClass}
                      value={form.quote_template_style || "vyavastha"}
                      onChange={(e) => handleChange("quote_template_style", e.target.value)}
                    >
                      <option value="vyavastha" className={selectOptionClass}>
                        Vyavastha Modern Luxury
                      </option>
                      <option value="nexa" className={selectOptionClass}>
                        Nexa Corporate Clean
                      </option>
                      <option value="vedavakya" className={selectOptionClass}>
                        Vedavakya Executive Table
                      </option>
                      <option value="proposal_booklet" className={selectOptionClass}>
                        Commercial Proposal Booklet
                      </option>
                    </select>
                  </div>

                  <div className="col-span-1 md:col-span-2">
                    <label htmlFor="default-introductions" className={labelClass}>
                      Default Quotation Introduction Text
                    </label>
                    <textarea
                      id="default-introductions"
                      rows={3}
                      className={`${inputClass} min-h-24 resize-none`}
                      value={form.introductions_list || ""}
                      onChange={(e) => handleChange("introductions_list", e.target.value)}
                      placeholder="e.g. We thank you for your enquiry and are pleased to submit our commercial proposal…"
                    />
                  </div>
                </div>
              </section>
            )}

            {/* TAB 5: LOCAL AI & INTELLIGENCE */}
            {activeTab === "ai" && (
              <section aria-labelledby="tab-ai-heading" className={cardSectionClass}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <h2
                      id="tab-ai-heading"
                      className="text-sm font-bold text-foreground uppercase tracking-wide flex items-center gap-2"
                    >
                      <Sparkles className="w-4 h-4 text-success" />
                      <span>Local Sub-1B AI &amp; Writing Intelligence</span>
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      On-premise micro-model (&lt;1B params). Optional assistive layer with zero cloud API traffic.
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-mono px-2.5 py-1 rounded-lg border inline-flex items-center gap-1.5 ${
                      aiOnline
                        ? "text-success bg-success/10 border-success/25"
                        : "text-warning bg-warning/10 border-warning/25"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        aiOnline ? "bg-success animate-pulse" : "bg-warning"
                      }`}
                    />
                    {aiDisplayStatus || (aiOnline ? "AI+ : Ready" : "AI+ : Offline")}
                  </span>
                </div>

                {/* Master AI Toggle */}
                <div className="p-4 rounded-xl border border-border bg-secondary/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-sm font-semibold text-foreground block">
                      Enable AI Features Across ERP
                    </span>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      When switched off, AI sparkles and Copilot drawers stay hidden while manual workflows run untouched.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isAiEnabled}
                    aria-label="Enable AI Features Across ERP"
                    onClick={() => {
                      const next = !isAiEnabled;
                      toggleAi(next);
                      toast.success(next ? "AI features enabled" : "AI features disabled");
                    }}
                    className="min-h-11 px-2 inline-flex items-center justify-center rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                  >
                    <span
                      className={`w-12 h-7 flex items-center rounded-full p-1 transition-colors border ${
                        isAiEnabled
                          ? "bg-success border-success justify-end"
                          : "bg-muted border-border justify-start"
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                    </span>
                  </button>
                </div>

                {/* Model Selection */}
                <div className="space-y-2">
                  <label htmlFor="ai-model-select" className={labelClass}>
                    Default Model (Supports Installed Ollama Models)
                  </label>
                  <select
                    id="ai-model-select"
                    className={inputClass}
                    value={selectedModel}
                    onChange={(e) => {
                      const val = e.target.value;
                      changeModel(val);
                      toast.success(`Active model set to ${val}`);
                    }}
                  >
                    <option value="auto" className={selectOptionClass}>
                      Auto: Lowest Size ({smallestModel || "Detecting…"})
                    </option>
                    {modelsList && modelsList.length > 0 ? (
                      modelsList.map((m) => (
                        <option key={m.name} value={m.name} className={selectOptionClass}>
                          {m.name} ({m.size_formatted}
                          {m.is_smallest ? " — Lowest Size / Recommended" : ""})
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="qwen2.5:0.5b" className={selectOptionClass}>
                          Qwen 2.5 0.5B Instruct (350 MB RAM — Recommended)
                        </option>
                        <option value="smollm2:360m" className={selectOptionClass}>
                          SmolLM2 360M Instruct (220 MB RAM — Ultra Light)
                        </option>
                        <option value="llama3.2:1b" className={selectOptionClass}>
                          Llama 3.2 1B Instruct (750 MB RAM)
                        </option>
                      </>
                    )}
                  </select>
                  <p className="text-[11px] text-muted-foreground">
                    nomo ai automatically discovers local Ollama models and selects the lowest-footprint model when set to Auto.
                  </p>
                </div>

                {/* Hardware & Zero-Load Governors */}
                <div className="space-y-3 pt-1">
                  <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                    Hardware &amp; Zero-Load Governors
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl border border-border bg-secondary/40">
                      <div className="text-xs font-semibold text-foreground">CPU Core Capping</div>
                      <div className="text-sm font-bold text-success mt-1 tabular-nums">
                        2 Threads Max
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Remaining CPU cores stay reserved for FastAPI, PostgreSQL, and PDF export.
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl border border-border bg-secondary/40">
                      <div className="text-xs font-semibold text-foreground">
                        Micro Context Limit
                      </div>
                      <div className="text-sm font-bold text-success mt-1 tabular-nums">
                        512 Tokens
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Caps KV cache allocation below 25 MB RAM per prompt.
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl border border-border bg-secondary/40">
                      <div className="text-xs font-semibold text-foreground">Memory Auto-Unload</div>
                      <div className="text-sm font-bold text-success mt-1 tabular-nums">
                        30 Seconds
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Model evicts from RAM after 30s inactivity. Idle footprint: 0 MB.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Persona & Per-User Memory Configuration */}
                <div className="space-y-4 pt-4 border-t border-border">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-success" />
                        <span>nomo ai Identity, Tone &amp; User Memory</span>
                      </h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Stored per operator to control assistant persona, department signature, and quoting rules.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {confirmResetMemory ? (
                        <div className="flex items-center gap-2 bg-destructive/10 border border-destructive/25 rounded-xl px-2.5 py-1">
                          <span className="text-[11px] font-semibold text-destructive">
                            Reset memory?
                          </span>
                          <button
                            type="button"
                            onClick={handleResetAiMemory}
                            className="min-h-9 px-3 rounded-lg bg-destructive text-destructive-foreground text-xs font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmResetMemory(false)}
                            className="min-h-9 px-2.5 rounded-lg bg-secondary text-foreground text-xs font-medium cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmResetMemory(true)}
                          className="min-h-11 px-3.5 rounded-xl border border-border hover:bg-secondary text-muted-foreground hover:text-foreground text-xs font-medium transition-colors cursor-pointer"
                        >
                          Reset Defaults
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSaveAiMemory()}
                        disabled={aiMemorySaving}
                        className="min-h-11 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{aiMemorySaving ? "Saving…" : "Save Memory"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="ai-assistant-name" className={labelClass}>
                        Assistant Name
                      </label>
                      <input
                        id="ai-assistant-name"
                        type="text"
                        className={inputClass}
                        value={aiMemory.assistant_name || "nomo ai"}
                        onChange={(e) =>
                          setAiMemory({ ...aiMemory, assistant_name: e.target.value })
                        }
                        placeholder="e.g. nomo ai"
                      />
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Branded name displayed in Copilot and variation headers.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="ai-dept-label" className={labelClass}>
                        Department &amp; Unit
                      </label>
                      <input
                        id="ai-dept-label"
                        type="text"
                        className={inputClass}
                        value={aiMemory.department_label || "Vedavakya AI Commercial Dept"}
                        onChange={(e) =>
                          setAiMemory({ ...aiMemory, department_label: e.target.value })
                        }
                        placeholder="e.g. Vedavakya AI Commercial Dept"
                      />
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Commercial department attribution for proposals.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="ai-tone" className={labelClass}>
                        Writing Style &amp; Tone
                      </label>
                      <select
                        id="ai-tone"
                        className={inputClass}
                        value={aiMemory.tone || "professional"}
                        onChange={(e) => setAiMemory({ ...aiMemory, tone: e.target.value })}
                      >
                        <option value="professional" className={selectOptionClass}>
                          Professional &amp; Commercial (Executive B2B)
                        </option>
                        <option value="concise" className={selectOptionClass}>
                          Direct &amp; Concise (Minimalist, Quick Specs)
                        </option>
                        <option value="technical" className={selectOptionClass}>
                          Technical &amp; Detailed (In-depth Engineering)
                        </option>
                      </select>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Governs default text variations and Copilot explanations.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="ai-industry" className={labelClass}>
                        Industry &amp; Commercial Domain
                      </label>
                      <input
                        id="ai-industry"
                        type="text"
                        className={inputClass}
                        value={aiMemory.industry_domain || ""}
                        onChange={(e) =>
                          setAiMemory({ ...aiMemory, industry_domain: e.target.value })
                        }
                        placeholder="e.g. Commercial Surveillance, IT Infrastructure, HVAC"
                      />
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Informs product normalization and Scope of Work terminology.
                      </p>
                    </div>
                  </div>

                  {/* Persistent Custom Rules */}
                  <div className="space-y-2.5 pt-2">
                    <label htmlFor="ai-new-rule" className={labelClass}>
                      Persistent Custom Quoting Rules (Company Memory)
                    </label>
                    <p className="text-[11px] text-muted-foreground">
                      Rules injected into prompts so nomo ai preserves formatting standards across SOW generation and Copilot chats.
                    </p>

                    <div className="space-y-2">
                      {(aiMemory.custom_rules || []).map((rule, idx) => (
                        <div
                          key={`${idx}-${rule.slice(0, 24)}`}
                          className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl border border-border bg-secondary/40 text-xs text-foreground"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" />
                            <span className="break-words">{rule}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomRule(idx)}
                            className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-lg text-destructive/80 hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer shrink-0"
                            aria-label={`Remove quoting rule ${idx + 1}`}
                            title="Remove rule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        id="ai-new-rule"
                        type="text"
                        className={`${inputClass} flex-1`}
                        value={newRuleInput}
                        onChange={(e) => setNewRuleInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomRule();
                          }
                        }}
                        placeholder="Add custom instruction (e.g. Include 1-year on-site warranty in all SOWs)…"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomRule}
                        className="min-h-11 px-4 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Rule</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Security Guardrail & Tenant Isolation Shield */}
                <div className="p-4 rounded-xl border border-success/25 bg-success/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-success/15 text-success shrink-0 mt-0.5">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                          Database &amp; Tenant Privacy Shield Active
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-success/15 text-success border border-success/25">
                          FAIL-CLOSED REGEX GUARD
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Queries attempting to extract user databases, table schemas, password hashes, or cross-tenant records are blocked before reaching the local model.
                      </p>
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-success bg-background/80 px-3 py-1.5 rounded-lg border border-success/25 shrink-0 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Zero Database Exfiltration</span>
                  </div>
                </div>

                {/* Privacy Guarantee Box */}
                <div className="p-3.5 rounded-xl border border-border bg-secondary/40 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-success shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <span className="font-semibold text-success">
                      100% On-Premise Privacy Guarantee:
                    </span>
                    <p className="text-muted-foreground mt-0.5">
                      Prompts execute locally over{" "}
                      <code className="font-mono text-foreground">127.0.0.1:11434</code>. Client names, pricing, and descriptions stay inside your infrastructure.
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 6: DATABASE & NOMO STUDIO */}
            {activeTab === "nomo" && (
              <section aria-labelledby="tab-nomo-heading" className={cardSectionClass}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <h2
                      id="tab-nomo-heading"
                      className="text-sm font-bold text-foreground uppercase tracking-wide"
                    >
                      PostgreSQL &amp; Nomo Database Studio
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Live relational cluster telemetry, row counts, and visual Nomo Studio explorer.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={loadDatabaseTelemetry}
                      disabled={dbLoading}
                      className="min-h-11 px-3.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw size={13} className={dbLoading ? "animate-spin" : ""} />
                      <span>Refresh Telemetry</span>
                    </button>
                    <span
                      className={`min-h-11 px-3 rounded-xl border text-[11px] font-mono inline-flex items-center gap-1.5 ${
                        dbHealthy
                          ? "text-success bg-success/10 border-success/25"
                          : "text-warning bg-warning/10 border-warning/25"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          dbHealthy ? "bg-success animate-pulse" : "bg-warning"
                        }`}
                      />
                      {dbHealthy ? "Operational" : "Standby"}
                    </span>
                  </div>
                </div>

                {/* Live Cluster Spec Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="bg-secondary/50 p-4 rounded-xl border border-border">
                    <span className="text-[11px] font-semibold text-muted-foreground block">
                      Engine Core
                    </span>
                    <span className="text-sm font-bold text-foreground mt-1 block truncate">
                      {dbOverview?.engine || nomoStatus.engine || "PostgreSQL"}
                    </span>
                    <span className="text-[11px] font-mono text-primary mt-1 block">
                      Schema: {dbOverview?.schema || "public"}
                    </span>
                  </div>

                  <div className="bg-secondary/50 p-4 rounded-xl border border-border">
                    <span className="text-[11px] font-semibold text-muted-foreground block">
                      Gateway Ports
                    </span>
                    <span className="text-sm font-bold text-foreground mt-1 block font-mono tabular-nums">
                      {nomoStatus.port || 5432} (DB) · 7450 (Studio)
                    </span>
                    <span className="text-[11px] text-success mt-1 block font-mono">
                      {dbOverview?.host || "127.0.0.1:5432"}
                    </span>
                  </div>

                  <div className="bg-secondary/50 p-4 rounded-xl border border-border">
                    <span className="text-[11px] font-semibold text-muted-foreground block">
                      Live Dataset Volume
                    </span>
                    <span className="text-sm font-bold text-foreground mt-1 block font-mono tabular-nums">
                      {dbOverview?.total_records?.toLocaleString() ?? "—"} rows
                    </span>
                    <span className="text-[11px] text-muted-foreground mt-1 block font-mono tabular-nums">
                      Across {dbOverview?.total_tables ?? displayedTables.length} tables
                    </span>
                  </div>

                  <div className="bg-secondary/50 p-4 rounded-xl border border-border">
                    <span className="text-[11px] font-semibold text-muted-foreground block">
                      Active Pool &amp; Latency
                    </span>
                    <span className="text-sm font-bold text-foreground mt-1 block font-mono tabular-nums">
                      {dbOverview?.active_connections ?? 1} conns ·{" "}
                      {dbOverview?.query_duration_ms !== undefined
                        ? `${dbOverview.query_duration_ms} ms`
                        : "Ready"}
                    </span>
                    <span className="text-[11px] text-muted-foreground mt-1 block truncate font-mono">
                      {nomoStatus.hardware_seal
                        ? `Seal: ${nomoStatus.hardware_seal}`
                        : "Nomo Data Gate Verified"}
                    </span>
                  </div>
                </div>

                {/* Direct Console Launch Card */}
                <div className="bg-primary/10 border border-primary/25 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Database size={18} className="text-primary" />
                      <h3 className="text-sm font-bold text-foreground">
                        Nomo Database Studio Web Console
                      </h3>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Inspect live PostgreSQL tables, metadata relationships, and read-only operational views on Port 7450.
                    </p>
                  </div>

                  <a
                    href="http://localhost:7450"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-11 px-5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors shadow-xs shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>Open Nomo Studio (7450)</span>
                    <ExternalLink size={14} />
                  </a>
                </div>

                {/* Registered Tables Live Status */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Database Tables &amp; Row Telemetry
                    </h4>
                    <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                      {displayedTables.length} tables
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {displayedTables.map((col) => (
                      <div
                        key={col.name}
                        className="bg-secondary/50 p-3 rounded-xl border border-border flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-mono font-bold text-foreground block truncate">
                            {col.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground block truncate">
                            {col.domain}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {typeof col.rows === "number" && (
                            <span className="text-[11px] font-mono text-primary bg-primary/10 px-1.5 py-0.5 rounded tabular-nums">
                              {col.rows}
                            </span>
                          )}
                          <Check size={14} className="text-success shrink-0" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* TAB 7: BACKUP & RECOVERY */}
            {activeTab === "backup" && (
              <section aria-labelledby="tab-backup-heading" className={cardSectionClass}>
                <div className="border-b border-border pb-4">
                  <h2
                    id="tab-backup-heading"
                    className="text-sm font-bold text-foreground uppercase tracking-wide"
                  >
                    Database Snapshots &amp; Disaster Recovery
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Generate atomic recovery points and restore transactional records safely.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-secondary/50 border border-border rounded-xl p-5">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Create Manual Snapshot</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Exports an isolated snapshot of all masters, vouchers, quotations, and numbering sequences.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setBackupLoading(true);
                      const toastId = toast.loading("Creating database snapshot…");
                      try {
                        await api.triggerBackup();
                        toast.success("Snapshot created successfully!", { id: toastId });
                        loadBackups();
                      } catch (err: unknown) {
                        const message =
                          err instanceof Error ? err.message : "Failed to create snapshot";
                        toast.error(message, { id: toastId });
                      } finally {
                        setBackupLoading(false);
                      }
                    }}
                    disabled={backupLoading}
                    className="min-h-11 px-5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors shadow-xs disabled:opacity-50 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ShieldCheck size={15} />
                    <span>{backupLoading ? "Creating…" : "Create Snapshot"}</span>
                  </button>
                </div>

                {/* Available Snapshots */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Available Snapshot Recovery Points
                    </h4>
                    <button
                      type="button"
                      onClick={loadBackups}
                      className="min-h-11 px-3 rounded-xl text-xs font-semibold text-primary hover:bg-primary/10 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw size={13} />
                      <span>Refresh List</span>
                    </button>
                  </div>

                  {backupList.length === 0 ? (
                    <div className="text-center py-10 text-xs text-muted-foreground bg-secondary/40 rounded-xl border border-border">
                      No previous snapshots recorded. Click &ldquo;Create Snapshot&rdquo; above to take your first backup.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 bg-secondary/50 p-4 rounded-xl border border-border">
                        <div className="flex-1">
                          <label htmlFor="snapshot-select" className={labelClass}>
                            Selected Recovery Archive
                          </label>
                          <select
                            id="snapshot-select"
                            className={inputClass}
                            value={selectedBackup}
                            onChange={(e) => {
                              setSelectedBackup(e.target.value);
                              setConfirmRestoreOpen(false);
                            }}
                          >
                            {backupList.map((b) => (
                              <option
                                key={b.filename}
                                value={b.filename}
                                className={selectOptionClass}
                              >
                                {b.filename} ({formatBytes(b.size_bytes ?? b.size)})
                                {b.created_at ? ` · ${b.created_at}` : ""}
                              </option>
                            ))}
                          </select>
                        </div>

                        {!confirmRestoreOpen && (
                          <button
                            type="button"
                            onClick={() => setConfirmRestoreOpen(true)}
                            disabled={restoreLoading || !selectedBackup}
                            className="min-h-11 px-5 bg-card hover:bg-destructive/10 text-foreground hover:text-destructive border border-border rounded-xl text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {restoreLoading ? "Restoring…" : "Restore Snapshot"}
                          </button>
                        )}
                      </div>

                      {confirmRestoreOpen && (
                        <div
                          role="alertdialog"
                          aria-label="Confirm database restore"
                          className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-2.5">
                            <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                            <p className="text-xs text-foreground">
                              Restore <span className="font-mono font-semibold">{selectedBackup}</span>?
                              Current operational tables will be replaced with this snapshot.
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmRestoreOpen(false)}
                              className="min-h-11 px-4 rounded-xl bg-card border border-border text-xs font-semibold text-foreground cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={restoreLoading}
                              onClick={async () => {
                                setRestoreLoading(true);
                                const toastId = toast.loading("Restoring snapshot…");
                                try {
                                  await api.restoreBackup(selectedBackup);
                                  setConfirmRestoreOpen(false);
                                  toast.success("Snapshot restored successfully!", { id: toastId });
                                } catch (err: unknown) {
                                  const message =
                                    err instanceof Error
                                      ? err.message
                                      : "Failed to restore snapshot";
                                  toast.error(message, { id: toastId });
                                } finally {
                                  setRestoreLoading(false);
                                }
                              }}
                              className="min-h-11 px-4 rounded-xl bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              {restoreLoading ? "Restoring…" : "Confirm Restore"}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Compact Ledger List of Snapshots */}
                      <div className="divide-y divide-border rounded-xl border border-border overflow-hidden bg-background">
                        {backupList.slice(0, 8).map((b) => {
                          const selected = b.filename === selectedBackup;
                          return (
                            <button
                              key={b.filename}
                              type="button"
                              onClick={() => {
                                setSelectedBackup(b.filename);
                                setConfirmRestoreOpen(false);
                              }}
                              className={`min-h-11 w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left text-xs transition-colors cursor-pointer ${
                                selected
                                  ? "bg-primary/10 text-foreground"
                                  : "hover:bg-secondary/50 text-muted-foreground"
                              }`}
                            >
                              <span className="font-mono font-semibold truncate text-foreground">
                                {b.filename}
                              </span>
                              <span className="flex items-center gap-3 shrink-0 font-mono text-[11px] tabular-nums">
                                <span>{formatBytes(b.size_bytes ?? b.size)}</span>
                                {b.created_at && (
                                  <span className="hidden sm:inline">{String(b.created_at)}</span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}
          </main>
        </div>

        {/* Sticky Unsaved Changes Bar */}
        {isDirty && (
          <div className="sticky bottom-4 z-20 bg-card/95 backdrop-blur-md border border-primary/30 rounded-2xl px-4 sm:px-5 py-3 shadow-lg flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <span className="w-2 h-2 rounded-full bg-warning animate-pulse shrink-0" />
              <span>You have unsaved organization preferences.</span>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="min-h-11 px-5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Save size={14} />
              <span>{saving ? "Saving…" : "Save Changes"}</span>
            </button>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
