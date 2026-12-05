"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Layers,
  Building2,
  Shield,
  Archive,
  FileCode2,
  Save,
  Upload,
  Trash2,
  Download,
  RefreshCw,
  Check,
  Loader2,
  Stamp,
  QrCode,
  FileText,
  History,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import toast from "react-hot-toast";
import { RoleGuard } from "@/components/RoleGuard";
import { api } from "@/api/client";

type StudioTab = "fields" | "company" | "roles" | "vault" | "snippets";
type FieldKey = "QUOTATION" | "SALES_INVOICE";
type AssetType = "logo" | "signature" | "stamp" | "letterhead";

interface RolePolicyRow {
  role_name: string;
  field_key: string;
  can_print: boolean;
  can_print_draft: boolean;
  can_apply_seal: boolean;
  can_apply_estamp: boolean;
  can_attach_qr: boolean;
  can_view_vault: boolean;
  can_download_vault: boolean;
  can_delete_vault: boolean;
  can_manage_templates: boolean;
  allowed_templates?: string[];
}

interface CatalogTemplateItem {
  id: string;
  name: string;
  description?: string;
  papers?: string[];
}

interface FieldConfigData {
  catalog?: CatalogTemplateItem[];
  default_template_id?: string;
  enabled_templates?: string[];
  default_paper_size?: string;
  default_copy_type?: string;
  primary_color?: string;
  accent_color?: string;
  font_family?: string;
  show_logo?: boolean;
  show_signature?: boolean;
  show_company_stamp?: boolean;
  show_bank_details?: boolean;
  show_hsn_summary?: boolean;
  show_item_photos?: boolean;
  show_salutation?: boolean;
  show_introduction?: boolean;
  show_scope_of_work?: boolean;
  auto_attach_qr?: boolean;
  watermark_drafts?: boolean;
  default_salutation?: string;
  default_introduction?: string;
  default_terms?: string;
  default_footer_text?: string;
  config_version?: number;
  updated_at?: string | null;
}

interface FieldFormState {
  default_template_id: string;
  enabled_templates: string[];
  default_paper_size: string;
  default_copy_type: string;
  primary_color: string;
  accent_color: string;
  font_family: string;
  show_logo: boolean;
  show_signature: boolean;
  show_company_stamp: boolean;
  show_bank_details: boolean;
  show_hsn_summary: boolean;
  show_item_photos: boolean;
  show_salutation: boolean;
  show_introduction: boolean;
  show_scope_of_work: boolean;
  auto_attach_qr: boolean;
  watermark_drafts: boolean;
  default_salutation: string;
  default_introduction: string;
  default_terms: string;
  default_footer_text: string;
}

type FieldBooleanFlagKey =
  | "show_logo"
  | "show_signature"
  | "show_company_stamp"
  | "show_bank_details"
  | "show_hsn_summary"
  | "show_item_photos"
  | "show_salutation"
  | "show_introduction"
  | "show_scope_of_work"
  | "auto_attach_qr"
  | "watermark_drafts";

interface CompanyProfileData {
  legal_name?: string;
  trade_name?: string;
  gstin?: string;
  address?: string;
  state?: string;
  state_code?: string;
  email?: string;
  phone?: string;
  config_version?: number;
  has_logo?: boolean;
  has_signature?: boolean;
  has_stamp?: boolean;
  has_letterhead?: boolean;
  legal_name_override?: string;
  trade_name_override?: string;
  tagline?: string;
  email_override?: string;
  phone_override?: string;
  phone2_override?: string;
  website?: string;
  bank_name?: string;
  bank_account_no?: string;
  bank_ifsc?: string;
  bank_branch?: string;
  upi_id?: string;
  signatory_name?: string;
  signatory_designation?: string;
  default_footer_text?: string;
  powered_by_text?: string;
  white_label_enabled?: boolean;
}

interface CompanyPrintFormState {
  legal_name_override: string;
  trade_name_override: string;
  tagline: string;
  email_override: string;
  phone_override: string;
  phone2_override: string;
  website: string;
  bank_name: string;
  bank_account_no: string;
  bank_ifsc: string;
  bank_branch: string;
  upi_id: string;
  signatory_name: string;
  signatory_designation: string;
  default_footer_text: string;
  powered_by_text: string;
  white_label_enabled: boolean;
}

interface PrintOverviewResponse {
  api_version?: string;
  caller?: {
    role?: string;
    email?: string;
  };
  field_configs?: Partial<Record<FieldKey, FieldConfigData>>;
  company_profile?: CompanyProfileData;
  role_policies?: RolePolicyRow[];
}

interface VaultAttachmentItem {
  id: string;
  file_name: string;
  file_url?: string;
  field_key?: string;
  template_id?: string;
  paper_size?: string;
  copy_type?: string;
  version?: number;
  api_version?: string;
  file_size?: number;
  is_latest?: boolean;
  generated_by_role?: string;
  generated_by_email?: string;
  sha256_hash?: string;
  created_at?: string;
}

interface PrintAuditLogItem {
  id: string;
  created_at?: string;
  action?: string;
  entity_type?: string;
  document_number?: string;
  template_id?: string;
  paper_size?: string;
  copy_type?: string;
  version?: number;
  api_version?: string;
  user_role?: string;
  user_email?: string;
  client_ip?: string;
  seal_applied?: boolean;
  estamp_applied?: boolean;
  verification_token?: string;
  sha256_hash?: string;
}

const DEFAULT_FIELD_FORM: FieldFormState = {
  default_template_id: "",
  enabled_templates: [],
  default_paper_size: "A4",
  default_copy_type: "ORIGINAL",
  primary_color: "#0F172A",
  accent_color: "#2563EB",
  font_family: "Helvetica",
  show_logo: true,
  show_signature: true,
  show_company_stamp: false,
  show_bank_details: true,
  show_hsn_summary: true,
  show_item_photos: false,
  show_salutation: true,
  show_introduction: true,
  show_scope_of_work: false,
  auto_attach_qr: false,
  watermark_drafts: true,
  default_salutation: "",
  default_introduction: "",
  default_terms: "",
  default_footer_text: "",
};

const DEFAULT_COMPANY_FORM: CompanyPrintFormState = {
  legal_name_override: "",
  trade_name_override: "",
  tagline: "",
  email_override: "",
  phone_override: "",
  phone2_override: "",
  website: "",
  bank_name: "",
  bank_account_no: "",
  bank_ifsc: "",
  bank_branch: "",
  upi_id: "",
  signatory_name: "",
  signatory_designation: "",
  default_footer_text: "",
  powered_by_text: "",
  white_label_enabled: false,
};

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

const inputClass =
  "min-h-11 w-full px-3.5 py-2.5 rounded-xl bg-background border border-input text-base sm:text-sm text-foreground placeholder:text-muted-foreground/70 hover:border-muted-foreground/50 focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35 transition-colors";
const selectOptionClass = "bg-card text-foreground";
const labelClass = "block text-xs font-semibold text-foreground mb-1.5";
const panelClass = "bg-card border border-border rounded-2xl p-5 sm:p-6 shadow-sm";

export default function PrintTemplateStudioPage() {
  const [activeTab, setActiveTab] = useState<StudioTab>("fields");
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [overview, setOverview] = useState<PrintOverviewResponse | null>(null);

  // Tab 1: Per-Field Template Governance
  const [selectedField, setSelectedField] = useState<FieldKey>("QUOTATION");
  const [fieldForm, setFieldForm] = useState<FieldFormState>(DEFAULT_FIELD_FORM);

  // Tab 2: Company Profile & Brand Assets
  const [companyForm, setCompanyForm] = useState<CompanyPrintFormState>(DEFAULT_COMPANY_FORM);
  const [assetUrls, setAssetUrls] = useState<Record<AssetType, string | null>>({
    logo: null,
    signature: null,
    stamp: null,
    letterhead: null,
  });
  const assetUrlsRef = useRef<Record<AssetType, string | null>>({
    logo: null,
    signature: null,
    stamp: null,
    letterhead: null,
  });
  const [uploadingAsset, setUploadingAsset] = useState<AssetType | null>(null);

  // Tab 3: RBAC Matrix
  const [roleRows, setRoleRows] = useState<RolePolicyRow[]>([]);

  // Tab 4: Vault & Audit Logs
  const [vaultView, setVaultView] = useState<"files" | "audit">("files");
  const [vaultFilterField, setVaultFilterField] = useState<string>("ALL");
  const [vaultSearch, setVaultSearch] = useState<string>("");
  const [vaultFiles, setVaultFiles] = useState<VaultAttachmentItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<PrintAuditLogItem[]>([]);
  const [vaultLoading, setVaultLoading] = useState<boolean>(false);

  // Tab 5: Smart Snippets
  const [snippetsMap, setSnippetsMap] = useState<Record<string, string[]>>({});
  const [activeSnippetCategory, setActiveSnippetCategory] = useState<string>("scope_of_work");
  const [newCategoryName, setNewCategoryName] = useState<string>("");
  const [newSnippetText, setNewSnippetText] = useState<string>("");

  const loadAssets = useCallback(async (profile?: CompanyProfileData) => {
    const nextUrls: Record<AssetType, string | null> = {
      logo: null,
      signature: null,
      stamp: null,
      letterhead: null,
    };
    const types: AssetType[] = ["logo", "signature", "stamp", "letterhead"];
    const flags: Record<AssetType, boolean> = {
      logo: Boolean(profile?.has_logo),
      signature: Boolean(profile?.has_signature),
      stamp: Boolean(profile?.has_stamp),
      letterhead: Boolean(profile?.has_letterhead),
    };

    await Promise.all(
      types.map(async (t) => {
        if (!flags[t]) return;
        try {
          nextUrls[t] = await api.fetchPrintAssetBlobUrl(t);
        } catch {
          nextUrls[t] = null;
        }
      })
    );

    Object.values(assetUrlsRef.current).forEach((u) => {
      if (u) URL.revokeObjectURL(u);
    });
    assetUrlsRef.current = nextUrls;
    setAssetUrls(nextUrls);
  }, []);

  const hydrateFieldForm = useCallback((ov: PrintOverviewResponse | null, fk: FieldKey) => {
    const fc = ov?.field_configs?.[fk];
    if (!fc) return;
    const allCatalogIds = (fc.catalog || []).map((c) => c.id);
    const enabledRaw = Array.isArray(fc.enabled_templates) ? fc.enabled_templates : ["*"];
    const resolvedEnabled = enabledRaw.includes("*") ? allCatalogIds : enabledRaw;

    setFieldForm({
      default_template_id: fc.default_template_id || allCatalogIds[0] || "",
      enabled_templates: resolvedEnabled,
      default_paper_size: fc.default_paper_size || "A4",
      default_copy_type: fc.default_copy_type || "ORIGINAL",
      primary_color: fc.primary_color || "#0F172A",
      accent_color: fc.accent_color || "#2563EB",
      font_family: fc.font_family || "Helvetica",
      show_logo: Boolean(fc.show_logo),
      show_signature: Boolean(fc.show_signature),
      show_company_stamp: Boolean(fc.show_company_stamp),
      show_bank_details: Boolean(fc.show_bank_details),
      show_hsn_summary: Boolean(fc.show_hsn_summary),
      show_item_photos: Boolean(fc.show_item_photos),
      show_salutation: Boolean(fc.show_salutation),
      show_introduction: Boolean(fc.show_introduction),
      show_scope_of_work: Boolean(fc.show_scope_of_work),
      auto_attach_qr: Boolean(fc.auto_attach_qr),
      watermark_drafts: Boolean(fc.watermark_drafts),
      default_salutation: fc.default_salutation || "",
      default_introduction: fc.default_introduction || "",
      default_terms: fc.default_terms || "",
      default_footer_text: fc.default_footer_text || "",
    });
  }, []);

  const applyOverviewData = useCallback(
    (ov: PrintOverviewResponse, fk: FieldKey) => {
      setOverview(ov);
      hydrateFieldForm(ov, fk);

      const cp = ov?.company_profile || {};
      setCompanyForm({
        legal_name_override: cp.legal_name_override || "",
        trade_name_override: cp.trade_name_override || "",
        tagline: cp.tagline || "",
        email_override: cp.email_override || "",
        phone_override: cp.phone_override || "",
        phone2_override: cp.phone2_override || "",
        website: cp.website || "",
        bank_name: cp.bank_name || "",
        bank_account_no: cp.bank_account_no || "",
        bank_ifsc: cp.bank_ifsc || "",
        bank_branch: cp.bank_branch || "",
        upi_id: cp.upi_id || "",
        signatory_name: cp.signatory_name || "",
        signatory_designation: cp.signatory_designation || "",
        default_footer_text: cp.default_footer_text || "",
        powered_by_text: cp.powered_by_text || "",
        white_label_enabled: Boolean(cp.white_label_enabled),
      });
      setRoleRows(Array.isArray(ov?.role_policies) ? ov.role_policies : []);
      loadAssets(cp);
    },
    [hydrateFieldForm, loadAssets]
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const ov: PrintOverviewResponse = await api.getPrintSettingsOverview();
      applyOverviewData(ov, selectedField);
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Failed to load Print Studio overview"));
    } finally {
      setLoading(false);
    }
  }, [selectedField, applyOverviewData]);

  const loadVaultAndAudit = useCallback(async () => {
    setVaultLoading(true);
    try {
      const [files, logs] = await Promise.all([
        api.listVaultFiles(vaultFilterField, 150).catch(() => []),
        api.listPrintAuditLogs(vaultFilterField, 150).catch(() => []),
      ]);
      setVaultFiles(Array.isArray(files) ? files : []);
      setAuditLogs(Array.isArray(logs) ? logs : []);
    } finally {
      setVaultLoading(false);
    }
  }, [vaultFilterField]);

  const readSnippetsFromStorage = useCallback((): Record<string, string[]> => {
    const loaded: Record<string, string[]> = {
      scope_of_work: [],
      payment_terms: [],
      warranty_terms: [],
    };
    if (typeof window === "undefined") return loaded;
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("smart_search_custom_")) {
        const cat = key.replace("smart_search_custom_", "");
        try {
          const parsed = JSON.parse(window.localStorage.getItem(key) || "[]");
          loaded[cat] = Array.isArray(parsed) ? parsed : [];
        } catch {
          loaded[cat] = [];
        }
      }
    }
    return loaded;
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getPrintSettingsOverview()
      .then((ov: PrintOverviewResponse) => {
        if (!active) return;
        applyOverviewData(ov, selectedField);
      })
      .catch((err: unknown) => {
        if (!active) return;
        toast.error(errorMessage(err, "Failed to load Print Studio overview"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    Promise.resolve().then(() => {
      if (active) setSnippetsMap(readSnippetsFromStorage());
    });

    return () => {
      active = false;
      Object.values(assetUrlsRef.current).forEach((u) => {
        if (u) URL.revokeObjectURL(u);
      });
    };
    // Initial hydration only; field toggles call handleSelectField directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectField = (fk: FieldKey) => {
    setSelectedField(fk);
    hydrateFieldForm(overview, fk);
  };

  useEffect(() => {
    if (activeTab !== "vault") return;
    let active = true;
    Promise.all([
      api.listVaultFiles(vaultFilterField, 150).catch(() => []),
      api.listPrintAuditLogs(vaultFilterField, 150).catch(() => []),
    ]).then(([files, logs]) => {
      if (!active) return;
      setVaultFiles(Array.isArray(files) ? files : []);
      setAuditLogs(Array.isArray(logs) ? logs : []);
      setVaultLoading(false);
    });
    return () => {
      active = false;
    };
  }, [activeTab, vaultFilterField]);

  const handleSaveFieldConfig = async () => {
    setSaving(true);
    try {
      await api.updateFieldPrintConfig(selectedField, fieldForm);
      toast.success(
        `${selectedField === "QUOTATION" ? "Quotation" : "Sales Tax Invoice"} settings saved`
      );
      await loadOverview();
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Failed to save field configuration"));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCompanyProfile = async () => {
    setSaving(true);
    try {
      await api.updateCompanyPrintProfile(companyForm);
      toast.success("Company print branding updated");
      await loadOverview();
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Failed to save company profile"));
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAsset = async (assetType: AssetType, file: File | undefined) => {
    if (!file) return;
    setUploadingAsset(assetType);
    try {
      await api.uploadPrintAsset(assetType, file);
      toast.success(`Uploaded ${assetType} asset`);
      await loadOverview();
    } catch (err: unknown) {
      toast.error(errorMessage(err, `Failed to upload ${assetType}`));
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleDeleteAsset = async (assetType: AssetType) => {
    setUploadingAsset(assetType);
    try {
      await api.deletePrintAsset(assetType);
      toast.success(`Removed ${assetType} asset`);
      await loadOverview();
    } catch (err: unknown) {
      toast.error(errorMessage(err, `Failed to remove ${assetType}`));
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleToggleRolePerm = (roleName: string, key: keyof RolePolicyRow) => {
    setRoleRows((prev) =>
      prev.map((r) => (r.role_name === roleName ? { ...r, [key]: !r[key] } : r))
    );
  };

  const handleSaveRoles = async () => {
    setSaving(true);
    try {
      await api.updateRolePrintPolicies(roleRows);
      toast.success("RBAC print & vault policy matrix saved");
      await loadOverview();
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Failed to save RBAC policies"));
    } finally {
      setSaving(false);
    }
  };

  const handleVaultDownload = async (att: VaultAttachmentItem) => {
    try {
      const { url } = await api.downloadVaultAttachmentBlob(att.id);
      const a = document.createElement("a");
      a.href = url;
      a.download = att.file_name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Vault download failed"));
    }
  };

  const handleVaultDelete = async (att: VaultAttachmentItem) => {
    try {
      await api.deleteVaultAttachment(att.id);
      toast.success(`Deleted ${att.file_name} (v${att.version})`);
      await loadVaultAndAudit();
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Failed to delete attachment"));
    }
  };

  const persistSnippets = (category: string, items: string[]) => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(`smart_search_custom_${category}`, JSON.stringify(items));
    setSnippetsMap((prev) => ({ ...prev, [category]: items }));
  };

  const handleAddSnippet = () => {
    const trimmed = newSnippetText.trim();
    if (!trimmed) return;
    const current = snippetsMap[activeSnippetCategory] || [];
    if (current.includes(trimmed)) {
      toast.error("Snippet already exists in this category");
      return;
    }
    persistSnippets(activeSnippetCategory, [...current, trimmed]);
    setNewSnippetText("");
    toast.success("Snippet added");
  };

  const currentFieldCfg = overview?.field_configs?.[selectedField];
  const catalogList: CatalogTemplateItem[] = currentFieldCfg?.catalog || [];
  const companyProfile = overview?.company_profile || {};

  const filteredVaultFiles = vaultFiles.filter((f) => {
    if (!vaultSearch.trim()) return true;
    const q = vaultSearch.toLowerCase();
    return (
      (f.file_name || "").toLowerCase().includes(q) ||
      (f.file_url || "").toLowerCase().includes(q) ||
      (f.generated_by_role || "").toLowerCase().includes(q) ||
      (f.generated_by_email || "").toLowerCase().includes(q) ||
      (f.sha256_hash || "").toLowerCase().includes(q) ||
      (f.template_id || "").toLowerCase().includes(q)
    );
  });

  const filteredAuditLogs = auditLogs.filter((l) => {
    if (!vaultSearch.trim()) return true;
    const q = vaultSearch.toLowerCase();
    return (
      (l.document_number || "").toLowerCase().includes(q) ||
      (l.action || "").toLowerCase().includes(q) ||
      (l.user_email || "").toLowerCase().includes(q) ||
      (l.user_role || "").toLowerCase().includes(q) ||
      (l.template_id || "").toLowerCase().includes(q) ||
      (l.sha256_hash || "").toLowerCase().includes(q)
    );
  });

  const booleanFlags: Array<[FieldBooleanFlagKey, string]> = [
    ["show_logo", "Company Logo"],
    ["show_signature", "Authorized Signature"],
    ["show_company_stamp", "Company Seal by Default"],
    ["show_bank_details", "Bank & UPI Block"],
    ["show_hsn_summary", "GST HSN Summary"],
    ["show_item_photos", "Item Photos"],
    ["show_salutation", "Salutation Greeting"],
    ["show_introduction", "Proposal Intro"],
    ["show_scope_of_work", "Scope of Work"],
    ["auto_attach_qr", "Embed Verify QR"],
    ["watermark_drafts", "Draft Watermark"],
  ];

  return (
    <RoleGuard minRole="admin">
      <div className="w-full flex flex-col gap-6 pb-16 text-foreground font-sans animate-fade-in">
        {/* ── Unified Cockpit Header & Sub-Navigation Switcher ── */}
        <header className="bg-card border border-border rounded-2xl p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                <Layers size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mb-1">
                  <Link
                    href="/settings"
                    className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Settings</span>
                  </Link>
                  <span aria-hidden="true">/</span>
                  <span className="text-foreground font-medium">Print, Seal &amp; RBAC Studio</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Print, Multi-Template, Company &amp; RBAC Governance
                </h1>
                <p className="text-xs text-muted-foreground mt-1">
                  Configure templates per commercial document type, manage company seals and Vault storage, and enforce role policies.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap self-start lg:self-auto">
              {overview?.caller && (
                <div className="min-h-11 px-3.5 rounded-xl bg-secondary/60 border border-border text-xs inline-flex items-center gap-2">
                  <span className="font-mono text-primary font-semibold">
                    API {overview.api_version || "v1"}
                  </span>
                  <span className="text-muted-foreground">·</span>
                  <span className="capitalize text-foreground font-medium">
                    {overview.caller.role?.replace("_", " ")}
                  </span>
                  <span className="text-muted-foreground hidden sm:inline">·</span>
                  <span className="text-muted-foreground truncate max-w-[180px] hidden sm:inline">
                    {overview.caller.email}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={loadOverview}
                disabled={loading}
                className="min-h-11 px-4 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Cohesive Sub-Nav Switcher */}
          <nav
            aria-label="Settings workspaces"
            className="mt-4 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3"
          >
            <div className="inline-flex flex-wrap items-center gap-1.5 bg-secondary/70 p-1 rounded-xl border border-border">
              <Link
                href="/settings"
                className="min-h-11 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 text-muted-foreground hover:text-foreground hover:bg-background/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <SlidersHorizontal size={14} />
                <span>General Settings</span>
              </Link>
              <Link
                href="/settings/templates"
                aria-current="page"
                className="min-h-11 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 bg-primary text-primary-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Layers size={14} />
                <span>Print, Seal &amp; RBAC Studio</span>
              </Link>
            </div>
          </nav>
        </header>

        {/* ── Horizontal Navigation Tabs ── */}
        <div
          role="tablist"
          aria-label="Print studio modules"
          className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
        >
          {[
            { id: "fields", label: "Field Templates", icon: Layers },
            { id: "company", label: "Company & Brand Assets", icon: Building2 },
            { id: "roles", label: "Role Permissions (RBAC)", icon: Shield },
            { id: "vault", label: "Saved Vault & Audit Logs", icon: Archive },
            { id: "snippets", label: "Smart Snippets", icon: FileCode2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setActiveTab(tab.id as StudioTab)}
                className={`min-h-11 shrink-0 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {loading && !overview ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <span className="text-xs font-medium">Loading print governance &amp; vault policies…</span>
          </div>
        ) : (
          <>
            {/* TAB 1: FIELD TEMPLATES */}
            {activeTab === "fields" && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card p-4 rounded-2xl border border-border shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectField("QUOTATION")}
                      className={`min-h-11 px-4 rounded-xl text-xs font-semibold border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        selectedField === "QUOTATION"
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-secondary/60 text-muted-foreground hover:text-foreground border-border"
                      }`}
                    >
                      Quotations (QUOTATION)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectField("SALES_INVOICE")}
                      className={`min-h-11 px-4 rounded-xl text-xs font-semibold border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        selectedField === "SALES_INVOICE"
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-secondary/60 text-muted-foreground hover:text-foreground border-border"
                      }`}
                    >
                      Sales Tax Invoices (SALES_INVOICE)
                    </button>
                  </div>
                  {currentFieldCfg && (
                    <div className="text-xs font-mono text-muted-foreground tabular-nums">
                      Config v{currentFieldCfg.config_version} · Updated{" "}
                      {formatDateTime(currentFieldCfg.updated_at)}
                    </div>
                  )}
                </div>

                {/* Template Cards Grid */}
                <section aria-labelledby="studio-designs-heading" className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 id="studio-designs-heading" className="text-sm font-bold text-foreground">
                      Available Designs for{" "}
                      {selectedField === "QUOTATION" ? "Quotations" : "Sales Tax Invoices"}
                    </h2>
                    <span className="text-xs text-muted-foreground">
                      Pick the default design and enable or restrict options for this model.
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {catalogList.map((tpl) => {
                      const isDefault = fieldForm.default_template_id === tpl.id;
                      const enabledList = fieldForm.enabled_templates || [];
                      const isEnabled = enabledList.includes(tpl.id);
                      return (
                        <div
                          key={tpl.id}
                          className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                            isDefault
                              ? "bg-card border-primary ring-1 ring-primary/25 shadow-sm"
                              : "bg-card border-border"
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-foreground">{tpl.name}</div>
                                <div className="text-[11px] font-mono text-muted-foreground truncate">
                                  {tpl.id}
                                </div>
                              </div>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-secondary text-foreground border border-border shrink-0">
                                {(tpl.papers || []).join("/")}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              {tpl.description}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                            <label className="min-h-11 inline-flex items-center gap-2 text-xs text-foreground cursor-pointer px-1">
                              <input
                                type="checkbox"
                                checked={isEnabled || isDefault}
                                disabled={isDefault}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? Array.from(new Set([...enabledList, tpl.id]))
                                    : enabledList.filter((id) => id !== tpl.id);
                                  setFieldForm((f) => ({ ...f, enabled_templates: next }));
                                }}
                                className="w-4 h-4 rounded border-input accent-primary"
                              />
                              <span>Enabled</span>
                            </label>

                            <button
                              type="button"
                              onClick={() => {
                                const nextEnabled = Array.from(new Set([...enabledList, tpl.id]));
                                const papers = tpl.papers || ["A4"];
                                const nextPaper = papers.includes(fieldForm.default_paper_size)
                                  ? fieldForm.default_paper_size
                                  : papers[0];
                                setFieldForm((f) => ({
                                  ...f,
                                  default_template_id: tpl.id,
                                  default_paper_size: nextPaper,
                                  enabled_templates: nextEnabled,
                                }));
                              }}
                              className={`min-h-11 px-3 rounded-xl text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                isDefault
                                  ? "bg-success/15 text-success border border-success/30"
                                  : "bg-secondary hover:bg-secondary/80 text-foreground border border-border"
                              }`}
                            >
                              {isDefault ? "Default" : "Set Default"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Layout, Colors, Toggles & Default Copy Text */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className={`${panelClass} space-y-5`}>
                    <h3 className="text-sm font-bold text-foreground">
                      Paper, Styling &amp; Visibility
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="field-default-paper" className={labelClass}>
                          Default Paper
                        </label>
                        <select
                          id="field-default-paper"
                          className={inputClass}
                          value={fieldForm.default_paper_size || "A4"}
                          onChange={(e) =>
                            setFieldForm((f) => ({ ...f, default_paper_size: e.target.value }))
                          }
                        >
                          <option value="A4" className={selectOptionClass}>
                            A4 Portrait
                          </option>
                          <option value="A5" className={selectOptionClass}>
                            A5 Compact
                          </option>
                          {selectedField === "SALES_INVOICE" && (
                            <option value="80MM" className={selectOptionClass}>
                              80mm Thermal POS
                            </option>
                          )}
                        </select>
                      </div>

                      {selectedField === "SALES_INVOICE" && (
                        <div>
                          <label htmlFor="field-default-copy" className={labelClass}>
                            Default Copy
                          </label>
                          <select
                            id="field-default-copy"
                            className={inputClass}
                            value={fieldForm.default_copy_type || "ORIGINAL"}
                            onChange={(e) =>
                              setFieldForm((f) => ({ ...f, default_copy_type: e.target.value }))
                            }
                          >
                            <option value="ORIGINAL" className={selectOptionClass}>
                              Original for Recipient
                            </option>
                            <option value="DUPLICATE" className={selectOptionClass}>
                              Duplicate for Transporter
                            </option>
                            <option value="TRIPLICATE" className={selectOptionClass}>
                              Triplicate for Supplier
                            </option>
                            <option value="ALL_COPIES" className={selectOptionClass}>
                              All 3 Copies
                            </option>
                          </select>
                        </div>
                      )}

                      <div>
                        <label htmlFor="field-font-family" className={labelClass}>
                          Font Family
                        </label>
                        <select
                          id="field-font-family"
                          className={inputClass}
                          value={fieldForm.font_family || "Helvetica"}
                          onChange={(e) =>
                            setFieldForm((f) => ({ ...f, font_family: e.target.value }))
                          }
                        >
                          <option value="Helvetica" className={selectOptionClass}>
                            Helvetica Clean
                          </option>
                          <option value="Times-Roman" className={selectOptionClass}>
                            Times Serif
                          </option>
                          <option value="Courier" className={selectOptionClass}>
                            Courier Monospace
                          </option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="field-primary-hex" className={labelClass}>
                          Primary Brand Hex
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            aria-label="Primary Brand Color Swatch"
                            type="color"
                            value={fieldForm.primary_color || "#0F172A"}
                            onChange={(e) =>
                              setFieldForm((f) => ({ ...f, primary_color: e.target.value }))
                            }
                            className="w-11 h-11 rounded-xl bg-background border border-input p-1 cursor-pointer shrink-0"
                          />
                          <input
                            id="field-primary-hex"
                            type="text"
                            className={`${inputClass} font-mono`}
                            value={fieldForm.primary_color || "#0F172A"}
                            onChange={(e) =>
                              setFieldForm((f) => ({ ...f, primary_color: e.target.value }))
                            }
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="field-accent-hex" className={labelClass}>
                          Accent Hex
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            aria-label="Accent Color Swatch"
                            type="color"
                            value={fieldForm.accent_color || "#2563EB"}
                            onChange={(e) =>
                              setFieldForm((f) => ({ ...f, accent_color: e.target.value }))
                            }
                            className="w-11 h-11 rounded-xl bg-background border border-input p-1 cursor-pointer shrink-0"
                          />
                          <input
                            id="field-accent-hex"
                            type="text"
                            className={`${inputClass} font-mono`}
                            value={fieldForm.accent_color || "#2563EB"}
                            onChange={(e) =>
                              setFieldForm((f) => ({ ...f, accent_color: e.target.value }))
                            }
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {booleanFlags.map(([key, label]) => (
                        <label
                          key={key}
                          className="min-h-11 flex items-center gap-2.5 text-xs font-medium text-foreground px-3 py-2 rounded-xl bg-secondary/40 border border-border cursor-pointer hover:bg-secondary/70 transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(fieldForm[key])}
                            onChange={(e) =>
                              setFieldForm((f) => ({ ...f, [key]: e.target.checked }))
                            }
                            className="w-4 h-4 rounded border-input accent-primary"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className={`${panelClass} space-y-4`}>
                    <h3 className="text-sm font-bold text-foreground">
                      Default Field Texts &amp; Terms
                    </h3>

                    <div>
                      <label htmlFor="field-salutation" className={labelClass}>
                        Default Salutation
                      </label>
                      <input
                        id="field-salutation"
                        type="text"
                        className={inputClass}
                        placeholder="Dear Sir/Madam,"
                        value={fieldForm.default_salutation || ""}
                        onChange={(e) =>
                          setFieldForm((f) => ({ ...f, default_salutation: e.target.value }))
                        }
                      />
                    </div>

                    <div>
                      <label htmlFor="field-intro" className={labelClass}>
                        Default Opening / Introduction
                      </label>
                      <textarea
                        id="field-intro"
                        rows={3}
                        className={`${inputClass} min-h-24 resize-none`}
                        placeholder="Opening paragraph included on proposals / invoices…"
                        value={fieldForm.default_introduction || ""}
                        onChange={(e) =>
                          setFieldForm((f) => ({ ...f, default_introduction: e.target.value }))
                        }
                      />
                    </div>

                    <div>
                      <label htmlFor="field-terms" className={labelClass}>
                        Default Terms &amp; Conditions
                      </label>
                      <textarea
                        id="field-terms"
                        rows={4}
                        className={`${inputClass} min-h-28 resize-none`}
                        placeholder="Payment, validity, warranty & jurisdiction terms…"
                        value={fieldForm.default_terms || ""}
                        onChange={(e) =>
                          setFieldForm((f) => ({ ...f, default_terms: e.target.value }))
                        }
                      />
                    </div>

                    <div>
                      <label htmlFor="field-footer-override" className={labelClass}>
                        Field Footer Override (Optional)
                      </label>
                      <input
                        id="field-footer-override"
                        type="text"
                        className={inputClass}
                        placeholder="Leaves company default footer when blank"
                        value={fieldForm.default_footer_text || ""}
                        onChange={(e) =>
                          setFieldForm((f) => ({ ...f, default_footer_text: e.target.value }))
                        }
                      />
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleSaveFieldConfig}
                        className="min-h-11 px-5 rounded-xl bg-primary hover:bg-primary/90 text-xs font-bold text-primary-foreground inline-flex items-center gap-2 transition disabled:opacity-50 cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {saving ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        <span>
                          Save {selectedField === "QUOTATION" ? "Quotation" : "Invoice"} Settings
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: COMPANY & BRAND ASSETS */}
            {activeTab === "company" && (
              <div className="space-y-6">
                {/* Active Tenant Issuer Identity Banner */}
                <div className="p-4 sm:p-5 rounded-2xl bg-card border border-border shadow-sm flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-foreground flex flex-wrap items-center gap-2">
                      <span>{companyProfile.legal_name || "Tenant Company Profile"}</span>
                      {companyProfile.gstin && (
                        <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-lg bg-success/10 text-success border border-success/25">
                          GSTIN: {companyProfile.gstin}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {companyProfile.address ||
                        "Registered address inherited from Tenant & Branch settings"}{" "}
                      · State: {companyProfile.state || "—"} ({companyProfile.state_code || "—"})
                    </div>
                  </div>
                  <div className="text-xs font-mono text-muted-foreground">
                    Profile v{companyProfile.config_version || 1}
                  </div>
                </div>

                {/* Brand Asset Upload Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {(
                    [
                      {
                        key: "logo",
                        title: "Company Logo",
                        hint: "Header emblem across quotations & invoices",
                      },
                      {
                        key: "signature",
                        title: "Authorized Signature",
                        hint: "Sign-off image above signatory designation",
                      },
                      {
                        key: "stamp",
                        title: "Official Company Seal",
                        hint: "Overlaid when Seal is toggled ON",
                      },
                      {
                        key: "letterhead",
                        title: "A4 Letterhead Sheet",
                        hint: "Full-bleed corporate stationery backdrop",
                      },
                    ] as { key: AssetType; title: string; hint: string }[]
                  ).map((item) => {
                    const previewUrl = assetUrls[item.key];
                    const isBusy = uploadingAsset === item.key;
                    return (
                      <div
                        key={item.key}
                        className="p-4 rounded-2xl bg-card border border-border shadow-sm flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs font-bold text-foreground">{item.title}</div>
                          <p className="text-[11px] text-muted-foreground mt-0.5">{item.hint}</p>
                        </div>

                        <div className="h-32 rounded-xl bg-background border border-dashed border-border flex items-center justify-center overflow-hidden p-2">
                          {previewUrl ? (
                            <img
                              src={previewUrl}
                              alt={item.title}
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              No {item.key} uploaded
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="min-h-11 flex-1 px-3 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-ring">
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>{previewUrl ? "Replace" : "Upload"}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="sr-only"
                              onChange={(e) => {
                                handleUploadAsset(item.key, e.target.files?.[0]);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          {previewUrl && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteAsset(item.key)}
                              className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl bg-destructive/10 hover:bg-destructive/15 text-destructive border border-destructive/25 cursor-pointer"
                              aria-label={`Delete ${item.title}`}
                              title={`Delete ${item.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Profile Overrides & Bank Form */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className={`${panelClass} space-y-4`}>
                    <h3 className="text-sm font-bold text-foreground">
                      Company Print Overrides &amp; Signatory
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="cp-legal-override" className={labelClass}>
                          Legal Name Override
                        </label>
                        <input
                          id="cp-legal-override"
                          type="text"
                          className={inputClass}
                          placeholder={companyProfile.legal_name || "Leave blank to inherit tenant"}
                          value={companyForm.legal_name_override || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({ ...f, legal_name_override: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-trade-override" className={labelClass}>
                          Trade Name Override
                        </label>
                        <input
                          id="cp-trade-override"
                          type="text"
                          className={inputClass}
                          placeholder={companyProfile.trade_name || "Trade name"}
                          value={companyForm.trade_name_override || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({ ...f, trade_name_override: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-tagline" className={labelClass}>
                          Print Tagline
                        </label>
                        <input
                          id="cp-tagline"
                          type="text"
                          className={inputClass}
                          placeholder="Enterprise Systems & Integrations"
                          value={companyForm.tagline || ""}
                          onChange={(e) => setCompanyForm((f) => ({ ...f, tagline: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-website" className={labelClass}>
                          Website URL
                        </label>
                        <input
                          id="cp-website"
                          type="text"
                          className={inputClass}
                          placeholder="https://company.example"
                          value={companyForm.website || ""}
                          onChange={(e) => setCompanyForm((f) => ({ ...f, website: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-email" className={labelClass}>
                          Print Email Override
                        </label>
                        <input
                          id="cp-email"
                          type="email"
                          className={inputClass}
                          placeholder={companyProfile.email || ""}
                          value={companyForm.email_override || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({ ...f, email_override: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-phone" className={labelClass}>
                          Primary Phone Override
                        </label>
                        <input
                          id="cp-phone"
                          type="text"
                          className={inputClass}
                          placeholder={companyProfile.phone || ""}
                          value={companyForm.phone_override || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({ ...f, phone_override: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-sig-name" className={labelClass}>
                          Signatory Name
                        </label>
                        <input
                          id="cp-sig-name"
                          type="text"
                          className={inputClass}
                          value={companyForm.signatory_name || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({ ...f, signatory_name: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-sig-role" className={labelClass}>
                          Signatory Designation
                        </label>
                        <input
                          id="cp-sig-role"
                          type="text"
                          className={inputClass}
                          value={companyForm.signatory_designation || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({ ...f, signatory_designation: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                  </div>

                  <div className={`${panelClass} space-y-4`}>
                    <h3 className="text-sm font-bold text-foreground">
                      Bank, UPI &amp; White-Label Attribution
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="cp-bank-name" className={labelClass}>
                          Bank Name
                        </label>
                        <input
                          id="cp-bank-name"
                          type="text"
                          className={inputClass}
                          value={companyForm.bank_name || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({ ...f, bank_name: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-bank-acc" className={labelClass}>
                          Account Number
                        </label>
                        <input
                          id="cp-bank-acc"
                          type="text"
                          className={`${inputClass} font-mono`}
                          value={companyForm.bank_account_no || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({ ...f, bank_account_no: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-bank-ifsc" className={labelClass}>
                          IFSC Code
                        </label>
                        <input
                          id="cp-bank-ifsc"
                          type="text"
                          className={`${inputClass} font-mono uppercase`}
                          value={companyForm.bank_ifsc || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({
                              ...f,
                              bank_ifsc: e.target.value.toUpperCase(),
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-bank-branch" className={labelClass}>
                          Branch Name
                        </label>
                        <input
                          id="cp-bank-branch"
                          type="text"
                          className={inputClass}
                          value={companyForm.bank_branch || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({ ...f, bank_branch: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-upi" className={labelClass}>
                          UPI ID (Settlement QR)
                        </label>
                        <input
                          id="cp-upi"
                          type="text"
                          className={`${inputClass} font-mono`}
                          value={companyForm.upi_id || ""}
                          onChange={(e) => setCompanyForm((f) => ({ ...f, upi_id: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="cp-powered" className={labelClass}>
                          Footer Attribution (&ldquo;Powered By&rdquo;)
                        </label>
                        <input
                          id="cp-powered"
                          type="text"
                          className={inputClass}
                          value={companyForm.powered_by_text || ""}
                          onChange={(e) =>
                            setCompanyForm((f) => ({ ...f, powered_by_text: e.target.value }))
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="cp-global-footer" className={labelClass}>
                        Global Footer Text
                      </label>
                      <input
                        id="cp-global-footer"
                        type="text"
                        className={inputClass}
                        value={companyForm.default_footer_text || ""}
                        onChange={(e) =>
                          setCompanyForm((f) => ({ ...f, default_footer_text: e.target.value }))
                        }
                      />
                    </div>

                    <label className="min-h-11 flex items-center gap-2.5 text-xs font-medium text-foreground p-3 rounded-xl bg-secondary/40 border border-border cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(companyForm.white_label_enabled)}
                        onChange={(e) =>
                          setCompanyForm((f) => ({ ...f, white_label_enabled: e.target.checked }))
                        }
                        className="w-4 h-4 rounded border-input accent-primary"
                      />
                      <span>Enable White-Label Printing (suppress platform attribution)</span>
                    </label>

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleSaveCompanyProfile}
                        className="min-h-11 px-5 rounded-xl bg-primary hover:bg-primary/90 text-xs font-bold text-primary-foreground inline-flex items-center gap-2 transition disabled:opacity-50 cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {saving ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        <span>Save Company Profile</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: ROLE PERMISSIONS (RBAC) */}
            {activeTab === "roles" && (
              <div className="space-y-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-card border border-border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-foreground">
                      Role-Based Print, Seal, e-Stamp &amp; Vault Matrix
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Enforced inside FastAPI routes prior to rendering PDFs or serving any Vault attachment.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveRoles}
                    className="min-h-11 px-5 rounded-xl bg-primary hover:bg-primary/90 text-xs font-bold text-primary-foreground inline-flex items-center gap-2 transition disabled:opacity-50 cursor-pointer shrink-0 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>Save RBAC Matrix</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-secondary/70 border-b border-border text-muted-foreground uppercase text-[10px]">
                      <tr>
                        <th className="px-4 py-3.5">Role</th>
                        <th className="px-3 py-3.5 text-center">Print</th>
                        <th className="px-3 py-3.5 text-center">Draft PDF</th>
                        <th className="px-3 py-3.5 text-center">Apply Seal</th>
                        <th className="px-3 py-3.5 text-center">e-Stamp</th>
                        <th className="px-3 py-3.5 text-center">Attach QR</th>
                        <th className="px-3 py-3.5 text-center">View Vault</th>
                        <th className="px-3 py-3.5 text-center">Download</th>
                        <th className="px-3 py-3.5 text-center">Delete Vault</th>
                        <th className="px-3 py-3.5 text-center">Manage Settings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {roleRows.map((row) => {
                        const cols: (keyof RolePolicyRow)[] = [
                          "can_print",
                          "can_print_draft",
                          "can_apply_seal",
                          "can_apply_estamp",
                          "can_attach_qr",
                          "can_view_vault",
                          "can_download_vault",
                          "can_delete_vault",
                          "can_manage_templates",
                        ];
                        return (
                          <tr
                            key={`${row.role_name}:${row.field_key}`}
                            className="hover:bg-secondary/40 transition-colors"
                          >
                            <td className="px-4 py-3 font-semibold text-foreground capitalize whitespace-nowrap">
                              {row.role_name.replace("_", " ")}
                              <span className="ml-1.5 text-[10px] font-mono text-muted-foreground">
                                ({row.field_key})
                              </span>
                            </td>
                            {cols.map((col) => (
                              <td key={col} className="px-3 py-3 text-center">
                                <input
                                  aria-label={`${row.role_name} ${col.replace(/_/g, " ")}`}
                                  type="checkbox"
                                  checked={Boolean(row[col])}
                                  onChange={() => handleToggleRolePerm(row.role_name, col)}
                                  className="w-4 h-4 rounded border-input accent-primary cursor-pointer"
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: SAVED VAULT & AUDIT LOGS */}
            {activeTab === "vault" && (
              <div className="space-y-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-card border border-border shadow-sm flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVaultView("files")}
                      className={`min-h-11 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition cursor-pointer ${
                        vaultView === "files"
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-secondary/60 text-foreground border-border hover:bg-secondary"
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Vault Files ({filteredVaultFiles.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVaultView("audit")}
                      className={`min-h-11 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition cursor-pointer ${
                        vaultView === "audit"
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-secondary/60 text-foreground border-border hover:bg-secondary"
                      }`}
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>Print Audit Ledger ({filteredAuditLogs.length})</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      aria-label="Filter vault by document field"
                      value={vaultFilterField}
                      onChange={(e) => setVaultFilterField(e.target.value)}
                      className="min-h-11 px-3.5 rounded-xl bg-background border border-input text-xs text-foreground"
                    >
                      <option value="ALL" className={selectOptionClass}>
                        All Fields
                      </option>
                      <option value="QUOTATION" className={selectOptionClass}>
                        Quotations
                      </option>
                      <option value="SALES_INVOICE" className={selectOptionClass}>
                        Sales Tax Invoices
                      </option>
                    </select>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        aria-label="Search vault files and audit logs"
                        type="text"
                        placeholder="Search file, user, role, hash…"
                        value={vaultSearch}
                        onChange={(e) => setVaultSearch(e.target.value)}
                        className="min-h-11 pl-9 pr-3.5 rounded-xl bg-background border border-input text-xs text-foreground placeholder:text-muted-foreground/70 w-56 sm:w-64 focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={loadVaultAndAudit}
                      className="min-h-11 px-3.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${vaultLoading ? "animate-spin" : ""}`} />
                      <span>Reload</span>
                    </button>
                  </div>
                </div>

                {vaultView === "files" ? (
                  <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-secondary/70 border-b border-border text-muted-foreground uppercase text-[10px]">
                        <tr>
                          <th className="px-4 py-3.5">Clean File &amp; Vault Path</th>
                          <th className="px-3 py-3.5">Field / Template</th>
                          <th className="px-3 py-3.5">Version &amp; API</th>
                          <th className="px-3 py-3.5">Issued By</th>
                          <th className="px-3 py-3.5">SHA-256</th>
                          <th className="px-3 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredVaultFiles.length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                              No Vault files recorded yet.
                            </td>
                          </tr>
                        )}
                        {filteredVaultFiles.map((att) => (
                          <tr key={att.id} className="hover:bg-secondary/40 transition-colors">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-foreground flex items-center gap-1.5">
                                <span>{att.file_name}</span>
                                {att.is_latest && (
                                  <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-success/10 text-success border border-success/25">
                                    Latest
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-muted-foreground truncate max-w-xs">
                                {att.file_url}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="text-foreground font-mono text-[11px]">
                                {att.field_key}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {att.template_id || "—"} · {att.paper_size || "A4"}
                                {att.copy_type ? ` · ${att.copy_type}` : ""}
                              </div>
                            </td>
                            <td className="px-3 py-3 font-mono text-[11px] tabular-nums">
                              <span className="text-foreground font-semibold">v{att.version}</span>{" "}
                              · <span className="text-muted-foreground">{att.api_version}</span>
                              <div className="text-[10px] text-muted-foreground">
                                {formatBytes(att.file_size || 0)}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="capitalize text-foreground">
                                {att.generated_by_role || "—"}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {att.generated_by_email || "—"}
                              </div>
                            </td>
                            <td className="px-3 py-3 font-mono text-[11px] text-muted-foreground">
                              {att.sha256_hash ? `${att.sha256_hash.slice(0, 14)}…` : "—"}
                              <div className="text-[10px] text-muted-foreground">
                                {formatDateTime(att.created_at)}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleVaultDownload(att)}
                                  className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground cursor-pointer"
                                  aria-label={`Download ${att.file_name}`}
                                  title="Download from Vault"
                                >
                                  <Download className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleVaultDelete(att)}
                                  className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl bg-destructive/10 hover:bg-destructive/15 border border-destructive/25 text-destructive cursor-pointer"
                                  aria-label={`Delete ${att.file_name}`}
                                  title="Delete Vault Entry"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-secondary/70 border-b border-border text-muted-foreground uppercase text-[10px]">
                        <tr>
                          <th className="px-4 py-3.5">Timestamp</th>
                          <th className="px-3 py-3.5">Action / Document</th>
                          <th className="px-3 py-3.5">Template / Version</th>
                          <th className="px-3 py-3.5">Actor / Role / IP</th>
                          <th className="px-3 py-3.5">Security &amp; Seals</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredAuditLogs.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                              No print audit events logged yet.
                            </td>
                          </tr>
                        )}
                        {filteredAuditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-secondary/40 transition-colors">
                            <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
                              {formatDateTime(log.created_at)}
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-mono text-xs font-semibold text-foreground">
                                {log.action}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {log.entity_type}{" "}
                                {log.document_number ? `· ${log.document_number}` : ""}
                              </div>
                            </td>
                            <td className="px-3 py-3 font-mono text-[11px]">
                              <div className="text-foreground">
                                {log.template_id} · {log.paper_size}
                                {log.copy_type ? ` · ${log.copy_type}` : ""}
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                v{log.version} · API {log.api_version}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="capitalize text-foreground">
                                {log.user_role || "—"}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {log.user_email || "—"}{" "}
                                {log.client_ip ? `· ${log.client_ip}` : ""}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {log.seal_applied && (
                                  <span className="px-2 py-0.5 rounded bg-success/10 text-success border border-success/25 text-[10px] inline-flex items-center gap-1">
                                    <Check className="w-3 h-3" /> Seal
                                  </span>
                                )}
                                {log.estamp_applied && (
                                  <span className="px-2 py-0.5 rounded bg-warning/10 text-warning border border-warning/25 text-[10px] inline-flex items-center gap-1">
                                    <Stamp className="w-3 h-3" /> e-Stamp
                                  </span>
                                )}
                                {log.verification_token && (
                                  <span className="px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/25 text-[10px] inline-flex items-center gap-1">
                                    <QrCode className="w-3 h-3" /> QR
                                  </span>
                                )}
                              </div>
                              {log.sha256_hash && (
                                <div className="text-[10px] font-mono text-muted-foreground mt-1">
                                  SHA {log.sha256_hash.slice(0, 14)}…
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: SMART SNIPPETS */}
            {activeTab === "snippets" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className={`${panelClass} space-y-3`}>
                  <h3 className="text-sm font-bold text-foreground">Snippet Categories</h3>
                  <div className="space-y-1.5">
                    {Object.keys(snippetsMap).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveSnippetCategory(cat)}
                        className={`min-h-11 w-full text-left px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition border cursor-pointer ${
                          activeSnippetCategory === cat
                            ? "bg-primary/12 text-foreground border-primary/30"
                            : "bg-transparent border-transparent text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
                        }`}
                      >
                        <span className="capitalize">{cat.replace(/_/g, " ")}</span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-background border border-border text-muted-foreground tabular-nums">
                          {(snippetsMap[cat] || []).length}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="pt-3 border-t border-border flex gap-2">
                    <input
                      aria-label="New snippet category name"
                      type="text"
                      placeholder="New category key…"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const slug = newCategoryName.trim().toLowerCase().replace(/\s+/g, "_");
                        if (!slug) return;
                        if (!snippetsMap[slug]) {
                          persistSnippets(slug, []);
                        }
                        setActiveSnippetCategory(slug);
                        setNewCategoryName("");
                      }}
                      className="min-h-11 px-4 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className={`lg:col-span-2 ${panelClass} space-y-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-foreground capitalize">
                      {activeSnippetCategory.replace(/_/g, " ")} Snippets
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      Stored locally per browser for fast proposal typing
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      aria-label="Add reusable snippet text"
                      type="text"
                      placeholder="Add reusable phrase or specification snippet…"
                      value={newSnippetText}
                      onChange={(e) => setNewSnippetText(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleAddSnippet()}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={handleAddSnippet}
                      className="min-h-11 px-4 rounded-xl bg-primary hover:bg-primary/90 text-xs font-bold text-primary-foreground inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {(snippetsMap[activeSnippetCategory] || []).length === 0 && (
                      <div className="p-6 rounded-xl bg-secondary/40 border border-border text-xs text-muted-foreground text-center">
                        No custom snippets in this category yet.
                      </div>
                    )}
                    {(snippetsMap[activeSnippetCategory] || []).map((snip, idx) => (
                      <div
                        key={`${idx}-${snip.slice(0, 20)}`}
                        className="px-3.5 py-2.5 rounded-xl bg-secondary/40 border border-border flex items-center justify-between gap-3"
                      >
                        <span className="text-xs text-foreground break-words">{snip}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (snippetsMap[activeSnippetCategory] || []).filter(
                              (_, i) => i !== idx
                            );
                            persistSnippets(activeSnippetCategory, updated);
                          }}
                          className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer shrink-0"
                          aria-label={`Delete snippet ${idx + 1}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </RoleGuard>
  );
}
