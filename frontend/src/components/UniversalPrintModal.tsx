"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  X,
  Printer,
  Download,
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
  FileText,
  Loader2,
  Stamp,
  Layers,
  Lock,
  Archive,
  Trash2,
  Eye,
  QrCode,
  Settings2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import { api, getAuthToken } from "@/api/client";

export type PrintTheme = "Standard" | "Classic" | "Minimal" | "Thermal";

export interface UniversalPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentType: "quotations" | "invoices" | "sales" | "quotes" | "purchases" | "purchase" | string;
  documentId: string;
  documentNumber?: string;
  clientName?: string;
  fieldKey?: "QUOTATION" | "SALES_INVOICE" | string;
  apiBasePath?: string;
}

export interface PrintTemplateOption {
  id: string;
  name: string;
  description: string;
  papers: string[];
  supports_photos: boolean;
  supports_seal: boolean;
  supports_estamp: boolean;
  supports_qr: boolean;
  is_default: boolean;
}

export interface PrintPermissions {
  role: string;
  user_id?: string | null;
  user_email?: string | null;
  can_print: boolean;
  can_print_draft: boolean;
  can_apply_seal: boolean;
  can_apply_estamp: boolean;
  can_attach_qr: boolean;
  can_view_vault: boolean;
  can_download_vault: boolean;
  can_delete_vault: boolean;
  can_manage_templates: boolean;
}

export interface FieldPrintOptionsResponse {
  api_version: string;
  field_key: string;
  title: string;
  default_template: string;
  default_paper_size: string;
  default_copy_type?: string | null;
  supports_copies: boolean;
  copies: string[];
  templates: PrintTemplateOption[];
  defaults: {
    show_logo?: boolean;
    show_signature?: boolean;
    show_seal?: boolean;
    show_qr?: boolean;
    show_hsn_table?: boolean;
    show_bank_details?: boolean;
    show_photos?: boolean;
    watermark_draft?: boolean;
  };
  permissions: PrintPermissions;
  config_version?: number;
}

export interface VaultAttachmentItem {
  id: string;
  entity_type: string;
  entity_id: string;
  field_key: string;
  version: number;
  is_latest: boolean;
  file_name: string;
  file_url: string;
  archive_path?: string | null;
  template_id?: string | null;
  paper_size?: string | null;
  copy_type?: string | null;
  api_version: string;
  file_size: number;
  sha256_hash?: string | null;
  generated_by_role?: string | null;
  generated_by_email?: string | null;
  verification_token?: string | null;
  created_at: string;
}

interface FieldTarget {
  supported: boolean;
  fieldKey: string;
  entityType: string;
  apiBasePath: string;
  label: string;
}

function resolveFieldTarget(
  documentType: string,
  explicitFieldKey?: string,
  explicitApiBasePath?: string
): FieldTarget {
  const fk = (explicitFieldKey || "").trim().toUpperCase();
  const dt = (documentType || "").trim().toLowerCase();

  if (fk === "QUOTATION" || dt === "quotations" || dt === "quotation" || dt === "quotes" || dt === "quote") {
    return {
      supported: true,
      fieldKey: "QUOTATION",
      entityType: "QUOTATION",
      apiBasePath: explicitApiBasePath || "/quotations",
      label: "Quotation",
    };
  }

  if (
    fk === "SALES_INVOICE" ||
    dt === "invoices" ||
    dt === "invoice" ||
    dt === "sales_invoice" ||
    dt === "sales-invoices" ||
    dt === "tax_invoice"
  ) {
    return {
      supported: true,
      fieldKey: "SALES_INVOICE",
      entityType: "SALES_INVOICE",
      apiBasePath: explicitApiBasePath || "/sales/invoices",
      label: "Sales Tax Invoice",
    };
  }

  if (explicitApiBasePath && explicitFieldKey) {
    return {
      supported: true,
      fieldKey: fk,
      entityType: fk,
      apiBasePath: explicitApiBasePath,
      label: fk.replace(/_/g, " "),
    };
  }

  return {
    supported: false,
    fieldKey: fk || dt.toUpperCase() || "UNKNOWN",
    entityType: dt || "unknown",
    apiBasePath: "",
    label: documentType || "Document",
  };
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const COPY_LABELS: Record<string, string> = {
  ORIGINAL: "Original for Recipient",
  DUPLICATE: "Duplicate for Transporter",
  TRIPLICATE: "Triplicate for Supplier",
  ALL_COPIES: "All 3 Copies (Combined)",
};

export default function UniversalPrintModal({
  isOpen,
  onClose,
  documentType,
  documentId,
  documentNumber,
  clientName,
  fieldKey,
  apiBasePath,
}: UniversalPrintModalProps) {
  const target = useMemo(
    () => resolveFieldTarget(documentType, fieldKey, apiBasePath),
    [documentType, fieldKey, apiBasePath]
  );

  const [activeTab, setActiveTab] = useState<"preview" | "vault">("preview");
  const [options, setOptions] = useState<FieldPrintOptionsResponse | null>(null);
  const [optionsLoading, setOptionsLoading] = useState<boolean>(false);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [selectedPaper, setSelectedPaper] = useState<string>("A4");
  const [selectedCopy, setSelectedCopy] = useState<string>("ORIGINAL");
  const [attachSeal, setAttachSeal] = useState<boolean>(false);
  const [attachEstamp, setAttachEstamp] = useState<boolean>(false);
  const [attachQr, setAttachQr] = useState<boolean>(true);
  const [attachLetterhead, setAttachLetterhead] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [downloadFilename, setDownloadFilename] = useState<string>("");

  // Provenance state from backend headers
  const [sha256Hash, setSha256Hash] = useState<string | null>(null);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [docVersion, setDocVersion] = useState<string | null>(null);
  const [apiVersion, setApiVersion] = useState<string>("v1");
  const [vaultPath, setVaultPath] = useState<string | null>(null);
  const [generatedRole, setGeneratedRole] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState<boolean>(false);

  // Vault versions
  const [vaultVersions, setVaultVersions] = useState<VaultAttachmentItem[]>([]);
  const [vaultLoading, setVaultLoading] = useState<boolean>(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState<string | null>(null);

  // Clean up object URL on unmount or replacement
  useEffect(() => {
    return () => {
      if (pdfBlobUrl) {
        URL.revokeObjectURL(pdfBlobUrl);
      }
    };
  }, [pdfBlobUrl]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const loadVaultVersions = useCallback(async () => {
    if (!target.supported || !documentId) return;
    setVaultLoading(true);
    try {
      const items = await api.listEntityVaultVersions(target.entityType, documentId);
      setVaultVersions(Array.isArray(items) ? items : []);
    } catch {
      // Non-blocking if caller role lacks vault view
      setVaultVersions([]);
    } finally {
      setVaultLoading(false);
    }
  }, [target.supported, target.entityType, documentId]);

  const supportsCopies = Boolean(options?.supports_copies);

  const triggerRender = useCallback(
    async (params: {
      template: string;
      paper: string;
      copy: string;
      seal: boolean;
      estamp: boolean;
      qr: boolean;
      letterhead: boolean;
    }) => {
      if (!target.supported || !documentId) return;

      setLoading(true);
      setRenderError(null);
      const toastId = toast.loading(`Rendering ${target.label} PDF…`);

      try {
        const cleanBase = target.apiBasePath.replace(/\/$/, "");
        const qs = new URLSearchParams({
          template: params.template,
          paper: params.paper,
          seal: params.seal ? "true" : "false",
          estamp: params.estamp ? "true" : "false",
          qr: params.qr ? "true" : "false",
        });

        if (target.fieldKey === "SALES_INVOICE" || supportsCopies) {
          qs.set("copy", params.copy || "ORIGINAL");
        }
        if (target.fieldKey === "QUOTATION") {
          qs.set("letterhead", params.letterhead ? "true" : "false");
        }

        const token = getAuthToken();
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const res = await fetch(`/api/v1${cleanBase}/${encodeURIComponent(documentId)}/print?${qs.toString()}`, {
          method: "GET",
          credentials: "include",
          headers,
          cache: "no-store",
        });

        if (!res.ok) {
          let msg = `Render failed (${res.status})`;
          try {
            const errJson = await res.json();
            msg = errJson.detail || errJson.title || errJson.message || msg;
          } catch {
            // ignore
          }
          throw new Error(msg);
        }

        const hash = res.headers.get("X-Document-SHA256") || res.headers.get("x-document-sha256");
        const verToken = res.headers.get("X-Verification-Token") || res.headers.get("x-verification-token");
        const versionHdr = res.headers.get("X-Document-Version") || res.headers.get("x-document-version");
        const apiHdr = res.headers.get("X-API-Version") || res.headers.get("x-api-version");
        const vaultHdr = res.headers.get("X-Vault-Path") || res.headers.get("x-vault-path");
        const roleHdr = res.headers.get("X-Generated-By-Role") || res.headers.get("x-generated-by-role");
        const dispHdr = res.headers.get("Content-Disposition") || res.headers.get("content-disposition") || "";

        const match = dispHdr.match(/filename="?([^"]+)"?/i);
        if (match?.[1]) {
          setDownloadFilename(match[1]);
        }

        setSha256Hash(hash);
        setVerificationToken(verToken);
        setDocVersion(versionHdr);
        if (apiHdr) setApiVersion(apiHdr);
        setVaultPath(vaultHdr);
        setGeneratedRole(roleHdr);

        const blob = await res.blob();
        setPdfBlobUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });

        toast.success(
          `Saved ${versionHdr ? `v${versionHdr}` : "PDF"} to Vault & sealed`,
          { id: toastId }
        );
        loadVaultVersions();
      } catch (err: any) {
        const msg = err?.message || "Failed to render PDF";
        setRenderError(msg);
        toast.error(msg, { id: toastId });
      } finally {
        setLoading(false);
      }
    },
    [target, documentId, supportsCopies, loadVaultVersions]
  );

  // Initialize modal when opened
  useEffect(() => {
    if (!isOpen) return;

    setActiveTab("preview");
    setOptionsError(null);
    setRenderError(null);
    setSha256Hash(null);
    setVerificationToken(null);
    setDocVersion(null);
    setVaultPath(null);
    setPdfBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    if (!target.supported || !documentId) return;

    let cancelled = false;
    const initModal = async () => {
      setOptionsLoading(true);
      try {
        const [opts] = await Promise.all([
          api.getFieldPrintOptions(target.apiBasePath) as Promise<FieldPrintOptionsResponse>,
          loadVaultVersions(),
        ]);
        if (cancelled) return;

        setOptions(opts);
        const initTpl = opts.default_template || opts.templates?.[0]?.id || "vyavastha";
        const tplMeta = opts.templates?.find((t) => t.id === initTpl);
        const initPaper =
          tplMeta && !tplMeta.papers.includes(opts.default_paper_size)
            ? tplMeta.papers[0] || "A4"
            : opts.default_paper_size || "A4";
        const initCopy = opts.default_copy_type || "ORIGINAL";
        const initSeal = Boolean(opts.permissions?.can_apply_seal && opts.defaults?.show_seal);
        const initQr = Boolean(opts.permissions?.can_attach_qr && opts.defaults?.show_qr !== false);

        setSelectedTemplate(initTpl);
        setSelectedPaper(initPaper);
        setSelectedCopy(initCopy);
        setAttachSeal(initSeal);
        setAttachEstamp(false);
        setAttachQr(initQr);
        setAttachLetterhead(true);
        setApiVersion(opts.api_version || "v1");

        if (opts.permissions?.can_print !== false) {
          await triggerRender({
            template: initTpl,
            paper: initPaper,
            copy: initCopy,
            seal: initSeal,
            estamp: false,
            qr: initQr,
            letterhead: true,
          });
        } else {
          setRenderError(`Role "${opts.permissions.role}" is not permitted to generate PDFs for ${target.label}.`);
        }
      } catch (err: any) {
        if (!cancelled) {
          setOptionsError(err?.message || "Failed to load field print options");
        }
      } finally {
        if (!cancelled) setOptionsLoading(false);
      }
    };

    initModal();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, documentId, target.supported, target.apiBasePath]);

  const activeTemplateMeta = useMemo(
    () => options?.templates?.find((t) => t.id === selectedTemplate) || null,
    [options, selectedTemplate]
  );

  const availablePapers = useMemo(() => {
    if (activeTemplateMeta?.papers?.length) return activeTemplateMeta.papers;
    return target.fieldKey === "QUOTATION" ? ["A4", "A5"] : ["A4", "A5"];
  }, [activeTemplateMeta, target.fieldKey]);

  const handleSelectTemplate = (tpl: PrintTemplateOption) => {
    const nextPaper = tpl.papers.includes(selectedPaper) ? selectedPaper : tpl.papers[0] || "A4";
    const nextSeal = tpl.supports_seal ? attachSeal : false;
    const nextEstamp = tpl.supports_estamp ? attachEstamp : false;
    const nextQr = tpl.supports_qr ? attachQr : false;
    setSelectedTemplate(tpl.id);
    setSelectedPaper(nextPaper);
    setAttachSeal(nextSeal);
    setAttachEstamp(nextEstamp);
    setAttachQr(nextQr);
    triggerRender({
      template: tpl.id,
      paper: nextPaper,
      copy: selectedCopy,
      seal: nextSeal,
      estamp: nextEstamp,
      qr: nextQr,
      letterhead: attachLetterhead,
    });
  };

  const handleSelectPaper = (paper: string) => {
    setSelectedPaper(paper);
    triggerRender({
      template: selectedTemplate,
      paper,
      copy: selectedCopy,
      seal: attachSeal,
      estamp: attachEstamp,
      qr: attachQr,
      letterhead: attachLetterhead,
    });
  };

  const handleSelectCopy = (copy: string) => {
    setSelectedCopy(copy);
    triggerRender({
      template: selectedTemplate,
      paper: selectedPaper,
      copy,
      seal: attachSeal,
      estamp: attachEstamp,
      qr: attachQr,
      letterhead: attachLetterhead,
    });
  };

  const handleCopyHash = () => {
    if (!sha256Hash) return;
    navigator.clipboard.writeText(sha256Hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  const buildCleanFilename = () => {
    if (downloadFilename) return downloadFilename;
    if (clientName) {
      const cleanClient = clientName
        .replace(/&/g, "_and_")
        .replace(/[^a-zA-Z0-9_\-\s]/g, "")
        .trim()
        .replace(/\s+/g, "_");
      const digits = (documentNumber || "").replace(/[^0-9]/g, "");
      const last4 = digits.length >= 4 ? digits.slice(-4) : digits ? digits.padStart(4, "0") : "0001";
      return `${cleanClient || "Document"} ${last4}.pdf`;
    }
    if (documentNumber) {
      const digits = documentNumber.replace(/[^0-9]/g, "");
      const last4 = digits.length >= 4 ? digits.slice(-4) : documentNumber;
      return `${target.label.replace(/\s+/g, "_")} ${last4}.pdf`;
    }
    return `Document_${documentId.slice(-6)}.pdf`;
  };

  const handleDownload = () => {
    if (!pdfBlobUrl) return;
    const a = document.createElement("a");
    a.href = pdfBlobUrl;
    a.download = buildCleanFilename();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleVaultPreviewOrDownload = async (att: VaultAttachmentItem, mode: "preview" | "download") => {
    try {
      const { url, sha256, version } = await api.downloadVaultAttachmentBlob(att.id);
      if (mode === "download") {
        const a = document.createElement("a");
        a.href = url;
        a.download = att.file_name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return;
      }
      setPdfBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setDownloadFilename(att.file_name);
      setSha256Hash(sha256 || att.sha256_hash || null);
      setDocVersion(version || String(att.version));
      setApiVersion(att.api_version || "v1");
      setVaultPath(att.file_url);
      setVerificationToken(att.verification_token || null);
      setGeneratedRole(att.generated_by_role || null);
      setActiveTab("preview");
      toast.success(`Loaded Vault v${att.version}`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Vault file");
    }
  };

  const handleDeleteVaultAttachment = async (att: VaultAttachmentItem) => {
    setDeletingAttachmentId(att.id);
    try {
      await api.deleteVaultAttachment(att.id);
      toast.success(`Removed Vault v${att.version}`);
      await loadVaultVersions();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Vault file");
    } finally {
      setDeletingAttachmentId(null);
    }
  };

  if (!isOpen) return null;

  const perms = options?.permissions;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-6xl h-[92vh] flex flex-col bg-zinc-950 border border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        {/* Top Bar */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] bg-zinc-900/80 flex items-center justify-between shrink-0 gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-zinc-800 border border-white/10 flex items-center justify-center text-emerald-400 shrink-0">
              <Printer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-tight text-white flex items-center gap-2 flex-wrap">
                <span>{options?.title || `${target.label} Print Studio`}</span>
                {documentNumber && (
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 border border-white/[0.08]">
                    {documentNumber}
                  </span>
                )}
                {docVersion && (
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    v{docVersion}
                  </span>
                )}
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-zinc-800/80 text-zinc-400 border border-white/[0.06]">
                  API {apiVersion}
                </span>
                {perms?.role && (
                  <span className="text-[11px] px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20 capitalize">
                    {perms.role.replace("_", " ")}
                  </span>
                )}
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {target.supported
                  ? "Per-model multi-template engine with Company governance & clean Vault archiving"
                  : `Field module: ${target.label}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {perms?.can_manage_templates && (
              <Link
                href="/settings/templates"
                onClick={onClose}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-xs font-medium text-zinc-300 border border-white/[0.08] transition"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Print Settings</span>
              </Link>
            )}
            {pdfBlobUrl && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const iframe = document.querySelector('iframe[title="Document PDF Preview"]') as HTMLIFrameElement;
                    if (iframe?.contentWindow) {
                      try {
                        iframe.contentWindow.focus();
                        iframe.contentWindow.print();
                        return;
                      } catch {
                        // fallback
                      }
                    }
                    window.open(pdfBlobUrl, "_blank")?.print();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shadow-xs transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 border border-white/[0.08] transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!target.supported ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="max-w-md space-y-2">
              <h3 className="text-base font-semibold text-white">
                Print Engine Pending for &ldquo;{target.label}&rdquo;
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Each module now uses its own isolated per-model templates rather than sharing a generic fallback.
                Quotations (<span className="font-mono text-zinc-300">QUOTATION</span>) and Sales Tax Invoices (
                <span className="font-mono text-zinc-300">SALES_INVOICE</span>) are live in this release.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-white border border-white/10"
            >
              Close
            </button>
          </div>
        ) : !documentId ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3 text-zinc-400">
            <FileText className="w-10 h-10 text-zinc-500" />
            <p className="text-sm font-medium text-zinc-200">Save the document first to generate a Vault PDF.</p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
            {/* Left Sidebar */}
            <div className="w-full md:w-88 lg:w-96 border-r border-white/[0.08] bg-zinc-900/40 p-4 flex flex-col overflow-hidden shrink-0">
              {/* Sub-tabs */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-950/70 border border-white/[0.06] mb-4 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab("preview")}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition ${
                    activeTab === "preview"
                      ? "bg-zinc-800 text-white shadow-xs"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Templates</span>
                </button>
                <button
                  type="button"
                  disabled={perms?.can_view_vault === false}
                  onClick={() => setActiveTab("vault")}
                  className={`py-1.5 px-2.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition disabled:opacity-40 ${
                    activeTab === "vault"
                      ? "bg-zinc-800 text-white shadow-xs"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Saved Vault ({vaultVersions.length})</span>
                </button>
              </div>

              {activeTab === "preview" ? (
                <div className="flex-1 overflow-y-auto pr-1 space-y-5">
                  {optionsLoading && (
                    <div className="flex items-center gap-2 text-xs text-zinc-400 py-4">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading templates & role policies…</span>
                    </div>
                  )}

                  {optionsError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                      {optionsError}
                    </div>
                  )}

                  {/* Field-Specific Templates */}
                  {options?.templates && (
                    <div>
                      <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block mb-2">
                        {target.label} Templates
                      </label>
                      <div className="space-y-2">
                        {options.templates.map((tpl) => {
                          const isSelected = selectedTemplate === tpl.id;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              disabled={loading}
                              onClick={() => handleSelectTemplate(tpl)}
                              className={`w-full text-left p-3 rounded-xl border transition flex flex-col gap-1.5 ${
                                isSelected
                                  ? "bg-zinc-800/95 border-emerald-500/50 text-white shadow-sm ring-1 ring-emerald-500/20"
                                  : "bg-zinc-900/50 border-white/[0.06] text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                                  {tpl.name}
                                  {tpl.is_default && (
                                    <span className="text-[9px] uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                                      Default
                                    </span>
                                  )}
                                </span>
                                <span className="text-[10px] font-mono text-zinc-400">
                                  {tpl.papers.join(" / ")}
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-400 leading-snug line-clamp-2">
                                {tpl.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Paper Size */}
                  <div>
                    <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block mb-2">
                      Paper Size
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {availablePapers.map((p) => (
                        <button
                          key={p}
                          type="button"
                          disabled={loading}
                          onClick={() => handleSelectPaper(p)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border transition ${
                            selectedPaper === p
                              ? "bg-zinc-100 text-zinc-950 border-white"
                              : "bg-zinc-900/60 text-zinc-300 border-white/[0.08] hover:bg-zinc-800"
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Invoice Copies */}
                  {(options?.supports_copies || target.fieldKey === "SALES_INVOICE") && (
                    <div>
                      <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block mb-2">
                        Statutory Copy Mode
                      </label>
                      <select
                        value={selectedCopy}
                        disabled={loading}
                        onChange={(e) => handleSelectCopy(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-white/[0.08] text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/50"
                      >
                        {(options?.copies || ["ORIGINAL", "DUPLICATE", "TRIPLICATE", "ALL_COPIES"]).map((c) => (
                          <option key={c} value={c}>
                            {COPY_LABELS[c] || c}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Role-Gated Security & Legal Overlays */}
                  <div className="pt-2 border-t border-white/[0.06] space-y-2">
                    <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block mb-1">
                      Company Governance & Overlays
                    </label>

                    {/* Seal */}
                    <label
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl bg-zinc-900/50 border border-white/[0.06] transition ${
                        !perms?.can_apply_seal || activeTemplateMeta?.supports_seal === false
                          ? "opacity-50 cursor-not-allowed"
                          : "cursor-pointer hover:bg-zinc-800/60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={attachSeal}
                        disabled={!perms?.can_apply_seal || activeTemplateMeta?.supports_seal === false || loading}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setAttachSeal(next);
                          triggerRender({
                            template: selectedTemplate,
                            paper: selectedPaper,
                            copy: selectedCopy,
                            seal: next,
                            estamp: attachEstamp,
                            qr: attachQr,
                            letterhead: attachLetterhead,
                          });
                        }}
                        className="mt-0.5 rounded border-zinc-700 bg-zinc-950 text-emerald-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-200">
                          <span className="flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                            Apply Company Seal
                          </span>
                          {!perms?.can_apply_seal && <Lock className="w-3 h-3 text-amber-400" />}
                        </div>
                        <p className="text-[10px] text-zinc-400 mt-0.5">
                          Overlays registered company stamp from Print Profile.
                        </p>
                      </div>
                    </label>

                    {/* QR */}
                    <label
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl bg-zinc-900/50 border border-white/[0.06] transition ${
                        !perms?.can_attach_qr || activeTemplateMeta?.supports_qr === false
                          ? "opacity-50 cursor-not-allowed"
                          : "cursor-pointer hover:bg-zinc-800/60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={attachQr}
                        disabled={!perms?.can_attach_qr || activeTemplateMeta?.supports_qr === false || loading}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setAttachQr(next);
                          triggerRender({
                            template: selectedTemplate,
                            paper: selectedPaper,
                            copy: selectedCopy,
                            seal: attachSeal,
                            estamp: attachEstamp,
                            qr: next,
                            letterhead: attachLetterhead,
                          });
                        }}
                        className="mt-0.5 rounded border-zinc-700 bg-zinc-950 text-emerald-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-200">
                          <span className="flex items-center gap-1.5">
                            <QrCode className="w-3.5 h-3.5 text-sky-400" />
                            Embed Public Verify QR
                          </span>
                          {!perms?.can_attach_qr && <Lock className="w-3 h-3 text-amber-400" />}
                        </div>
                        <p className="text-[10px] text-zinc-400 mt-0.5">
                          Adds cryptographic verification QR & ledger token.
                        </p>
                      </div>
                    </label>

                    {/* e-Stamp */}
                    <label
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl bg-zinc-900/50 border border-white/[0.06] transition ${
                        !perms?.can_apply_estamp || activeTemplateMeta?.supports_estamp === false
                          ? "opacity-50 cursor-not-allowed"
                          : "cursor-pointer hover:bg-zinc-800/60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={attachEstamp}
                        disabled={!perms?.can_apply_estamp || activeTemplateMeta?.supports_estamp === false || loading}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setAttachEstamp(next);
                          triggerRender({
                            template: selectedTemplate,
                            paper: selectedPaper,
                            copy: selectedCopy,
                            seal: attachSeal,
                            estamp: next,
                            qr: attachQr,
                            letterhead: attachLetterhead,
                          });
                        }}
                        className="mt-0.5 rounded border-zinc-700 bg-zinc-950 text-emerald-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-200">
                          <span className="flex items-center gap-1.5">
                            <Stamp className="w-3.5 h-3.5 text-amber-400" />
                            Attach Statutory e-Stamp Cover
                          </span>
                          {!perms?.can_apply_estamp && <Lock className="w-3 h-3 text-amber-400" />}
                        </div>
                        <p className="text-[10px] text-zinc-400 mt-0.5">
                          Prepends statutory digital e-Stamp certificate sheet.
                        </p>
                      </div>
                    </label>
                  </div>

                  {/* Provenance Card */}
                  {sha256Hash && (
                    <div className="p-3 rounded-xl bg-zinc-950/90 border border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                          <ShieldCheck className="w-4 h-4" />
                          <span>Vault &amp; Integrity Receipt</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyHash}
                          className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white px-2 py-0.5 rounded bg-zinc-800 transition"
                        >
                          {copiedHash ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedHash ? "Copied" : "SHA"}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                        <div className="bg-zinc-900/90 rounded px-2 py-1 border border-white/[0.04]">
                          <span className="text-zinc-500 block">Version / API</span>
                          <span className="font-mono text-zinc-200">
                            {docVersion ? `v${docVersion}` : "v1"} · {apiVersion}
                          </span>
                        </div>
                        <div className="bg-zinc-900/90 rounded px-2 py-1 border border-white/[0.04]">
                          <span className="text-zinc-500 block">Issued Role</span>
                          <span className="font-mono text-zinc-200 capitalize">{generatedRole || perms?.role || "—"}</span>
                        </div>
                      </div>

                      {vaultPath && (
                        <div>
                          <div className="text-[10px] uppercase font-mono text-zinc-500 mb-0.5">Clean Vault Path</div>
                          <div className="font-mono text-[10px] text-zinc-300 break-all bg-zinc-900 p-1.5 rounded border border-white/[0.04]">
                            {vaultPath}
                          </div>
                        </div>
                      )}

                      <div>
                        <div className="text-[10px] uppercase font-mono text-zinc-500 mb-0.5">SHA-256</div>
                        <div className="font-mono text-[10px] text-zinc-300 break-all bg-zinc-900 p-1.5 rounded border border-white/[0.04]">
                          {sha256Hash}
                        </div>
                      </div>

                      {verificationToken && (
                        <div className="pt-1 border-t border-white/[0.06]">
                          <a
                            href={`/verify/${verificationToken}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-zinc-300 hover:text-emerald-400 flex items-center gap-1 font-medium transition"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open Public Verification</span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Saved Vault Versions Tab */
                <div className="flex-1 overflow-y-auto pr-1 space-y-2.5">
                  {vaultLoading && (
                    <div className="flex items-center gap-2 text-xs text-zinc-400 py-4">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading Vault archive…</span>
                    </div>
                  )}
                  {!vaultLoading && vaultVersions.length === 0 && (
                    <div className="p-4 rounded-xl bg-zinc-900/50 border border-white/[0.06] text-xs text-zinc-400 text-center">
                      No Vault revisions archived yet for this document.
                    </div>
                  )}
                  {vaultVersions.map((att) => (
                    <div
                      key={att.id}
                      className="p-3 rounded-xl bg-zinc-900/60 border border-white/[0.07] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-xs font-semibold text-white">v{att.version}</span>
                            {att.is_latest && (
                              <span className="text-[9px] uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                Latest
                              </span>
                            )}
                            {att.template_id && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                                {att.template_id}
                              </span>
                            )}
                            {att.paper_size && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                                {att.paper_size}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-medium text-zinc-200 truncate mt-1">{att.file_name}</div>
                          <div className="text-[10px] text-zinc-500 mt-0.5">
                            {formatBytes(att.file_size)} · {att.api_version} ·{" "}
                            {att.generated_by_role || "system"}
                            {att.generated_by_email ? ` (${att.generated_by_email})` : ""}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          disabled={perms?.can_download_vault === false}
                          onClick={() => handleVaultPreviewOrDownload(att, "preview")}
                          className="flex-1 py-1 px-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] text-zinc-200 flex items-center justify-center gap-1 disabled:opacity-40"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          disabled={perms?.can_download_vault === false}
                          onClick={() => handleVaultPreviewOrDownload(att, "download")}
                          className="flex-1 py-1 px-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] text-zinc-200 flex items-center justify-center gap-1 disabled:opacity-40"
                        >
                          <Download className="w-3 h-3" />
                          <span>Download</span>
                        </button>
                        {perms?.can_delete_vault && (
                          <button
                            type="button"
                            disabled={deletingAttachmentId === att.id}
                            onClick={() => handleDeleteVaultAttachment(att)}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 disabled:opacity-40"
                            title="Delete revision"
                          >
                            {deletingAttachmentId === att.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Bottom Re-render trigger */}
              <div className="pt-3 mt-3 border-t border-white/[0.06] shrink-0">
                <button
                  type="button"
                  disabled={loading || optionsLoading || perms?.can_print === false}
                  onClick={() =>
                    triggerRender({
                      template: selectedTemplate,
                      paper: selectedPaper,
                      copy: selectedCopy,
                      seal: attachSeal,
                      estamp: attachEstamp,
                      qr: attachQr,
                      letterhead: attachLetterhead,
                    })
                  }
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold shadow transition disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-zinc-950" />
                      <span>Rendering &amp; Archiving…</span>
                    </>
                  ) : (
                    <>
                      <Printer className="w-4 h-4" />
                      <span>Re-render &amp; Save Version</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Preview Pane */}
            <div className="flex-1 bg-zinc-950 p-4 sm:p-6 flex flex-col items-center justify-center relative overflow-hidden">
              {loading && !pdfBlobUrl && (
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="w-10 h-10 border-2 border-zinc-700 border-t-emerald-400 rounded-full animate-spin" />
                  <div className="text-sm font-medium text-zinc-200">
                    Rendering {target.label} vector PDF…
                  </div>
                  <div className="text-xs text-zinc-500">
                    Applying company branding, role checks, Vault versioning, and SHA-256 digest.
                  </div>
                </div>
              )}

              {renderError && !pdfBlobUrl && (
                <div className="max-w-md p-5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-center space-y-2">
                  <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
                  <div className="text-sm font-semibold text-rose-200">Cannot Render PDF</div>
                  <p className="text-xs text-rose-300/90">{renderError}</p>
                </div>
              )}

              {!loading && !renderError && !pdfBlobUrl && (
                <div className="flex flex-col items-center gap-2 text-center text-zinc-500">
                  <FileText className="w-12 h-12 stroke-[1.2]" />
                  <p className="text-sm">Select a template to render preview.</p>
                </div>
              )}

              {pdfBlobUrl && (
                <div className="w-full h-full rounded-xl overflow-hidden border border-white/[0.08] shadow-2xl bg-zinc-900">
                  <iframe
                    src={`${pdfBlobUrl}#toolbar=0&navpanes=0`}
                    title="Document PDF Preview"
                    className="w-full h-full border-0"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
