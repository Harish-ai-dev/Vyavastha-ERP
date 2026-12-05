"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Printer,
  Download,
  ShieldCheck,
  Copy,
  Check,
  ExternalLink,
  Stamp,
  QrCode,
  Lock,
  Loader2,
  AlertCircle,
  Layers,
  Archive,
  Eye,
  Settings2,
  Sparkles,
  FileText,
} from "lucide-react";
import toast from "react-hot-toast";
import { api, getAuthToken } from "@/api/client";
import type {
  FieldPrintOptionsResponse,
  PrintTemplateOption,
  VaultAttachmentItem,
} from "@/components/UniversalPrintModal";

interface StandalonePrintStudioProps {
  documentId: string;
  fieldKey: "QUOTATION" | "SALES_INVOICE";
  backHref: string;
  backLabel: string;
}

const COPY_LABELS: Record<string, string> = {
  ORIGINAL: "Original for Recipient",
  DUPLICATE: "Duplicate for Transporter",
  TRIPLICATE: "Triplicate for Supplier",
  ALL_COPIES: "All 3 Copies (Combined)",
};

export default function StandalonePrintStudio({
  documentId,
  fieldKey,
  backHref,
  backLabel,
}: StandalonePrintStudioProps) {
  const isInvoice = fieldKey === "SALES_INVOICE";
  const apiBasePath = isInvoice ? "/sales/invoices" : "/quotations";
  const entityType = isInvoice ? "SALES_INVOICE" : "QUOTATION";
  const fieldLabel = isInvoice ? "Sales Tax Invoice" : "Quotation";

  const [docMeta, setDocMeta] = useState<any>(null);
  const [options, setOptions] = useState<FieldPrintOptionsResponse | null>(null);
  const [initLoading, setInitLoading] = useState<boolean>(true);
  const [initError, setInitError] = useState<string | null>(null);

  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [selectedPaper, setSelectedPaper] = useState<string>("A4");
  const [selectedCopy, setSelectedCopy] = useState<string>("ORIGINAL");
  const [attachSeal, setAttachSeal] = useState<boolean>(false);
  const [attachEstamp, setAttachEstamp] = useState<boolean>(false);
  const [attachQr, setAttachQr] = useState<boolean>(true);

  const [rendering, setRendering] = useState<boolean>(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [downloadFilename, setDownloadFilename] = useState<string>("");

  const [sha256Hash, setSha256Hash] = useState<string | null>(null);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [docVersion, setDocVersion] = useState<string | null>(null);
  const [apiVersion, setApiVersion] = useState<string>("v1");
  const [vaultPath, setVaultPath] = useState<string | null>(null);
  const [generatedRole, setGeneratedRole] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState<boolean>(false);

  const [vaultVersions, setVaultVersions] = useState<VaultAttachmentItem[]>([]);
  const [activeTab, setActiveTab] = useState<"controls" | "vault">("controls");

  useEffect(() => {
    return () => {
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    };
  }, [pdfBlobUrl]);

  const loadVaultVersions = useCallback(async () => {
    if (!documentId) return;
    try {
      const rows = await api.listEntityVaultVersions(entityType, documentId);
      setVaultVersions(Array.isArray(rows) ? rows : []);
    } catch {
      setVaultVersions([]);
    }
  }, [entityType, documentId]);

  const renderPdf = useCallback(
    async (params: {
      template: string;
      paper: string;
      copy: string;
      seal: boolean;
      estamp: boolean;
      qr: boolean;
    }) => {
      if (!documentId) return;
      setRendering(true);
      setRenderError(null);
      const toastId = toast.loading(`Rendering ${fieldLabel} PDF…`);

      try {
        const qs = new URLSearchParams({
          template: params.template,
          paper: params.paper,
          seal: params.seal ? "true" : "false",
          estamp: params.estamp ? "true" : "false",
          qr: params.qr ? "true" : "false",
        });
        if (isInvoice) qs.set("copy", params.copy || "ORIGINAL");

        const token = getAuthToken();
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const res = await fetch(
          `/api/v1${apiBasePath}/${encodeURIComponent(documentId)}/print?${qs.toString()}`,
          { method: "GET", credentials: "include", headers, cache: "no-store" }
        );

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

        const dispHdr = res.headers.get("Content-Disposition") || res.headers.get("content-disposition") || "";
        const match = dispHdr.match(/filename="?([^"]+)"?/i);
        if (match?.[1]) setDownloadFilename(match[1]);

        setSha256Hash(res.headers.get("X-Document-SHA256") || res.headers.get("x-document-sha256"));
        setVerificationToken(res.headers.get("X-Verification-Token") || res.headers.get("x-verification-token"));
        setDocVersion(res.headers.get("X-Document-Version") || res.headers.get("x-document-version"));
        setApiVersion(res.headers.get("X-API-Version") || res.headers.get("x-api-version") || "v1");
        setVaultPath(res.headers.get("X-Vault-Path") || res.headers.get("x-vault-path"));
        setGeneratedRole(res.headers.get("X-Generated-By-Role") || res.headers.get("x-generated-by-role"));

        const blob = await res.blob();
        setPdfBlobUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });

        toast.success("PDF generated & archived to Vault", { id: toastId });
        loadVaultVersions();
      } catch (err: any) {
        const msg = err?.message || "Failed to generate PDF";
        setRenderError(msg);
        toast.error(msg, { id: toastId });
      } finally {
        setRendering(false);
      }
    },
    [documentId, apiBasePath, fieldLabel, isInvoice, loadVaultVersions]
  );

  useEffect(() => {
    if (!documentId) return;
    let cancelled = false;

    const bootstrap = async () => {
      setInitLoading(true);
      setInitError(null);
      try {
        const [opts, doc] = await Promise.all([
          api.getFieldPrintOptions(apiBasePath) as Promise<FieldPrintOptionsResponse>,
          (isInvoice ? api.getInvoice(documentId) : api.getQuotation(documentId)).catch(() => null),
          loadVaultVersions(),
        ]);
        if (cancelled) return;

        setOptions(opts);
        setDocMeta(doc);

        const initTpl = opts.default_template || opts.templates?.[0]?.id || (isInvoice ? "tax_invoice" : "vyavastha");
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
        setAttachQr(initQr);

        if (opts.permissions?.can_print !== false) {
          await renderPdf({
            template: initTpl,
            paper: initPaper,
            copy: initCopy,
            seal: initSeal,
            estamp: false,
            qr: initQr,
          });
        } else {
          setRenderError(`Role "${opts.permissions.role}" is blocked from printing ${fieldLabel}.`);
        }
      } catch (err: any) {
        if (!cancelled) setInitError(err?.message || `Failed to load ${fieldLabel} print studio`);
      } finally {
        if (!cancelled) setInitLoading(false);
      }
    };

    bootstrap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId, apiBasePath, isInvoice]);

  const activeTemplateMeta = useMemo(
    () => options?.templates?.find((t) => t.id === selectedTemplate) || null,
    [options, selectedTemplate]
  );

  const availablePapers = useMemo(() => {
    if (activeTemplateMeta?.papers?.length) return activeTemplateMeta.papers;
    return ["A4", "A5"];
  }, [activeTemplateMeta]);

  const docNumber =
    docMeta?.invoice_number ||
    docMeta?.voucher_no ||
    docMeta?.quote_number ||
    docMeta?.ref_no ||
    docMeta?.quotation_number ||
    documentId;

  const perms = options?.permissions;

  const handleDownload = () => {
    if (!pdfBlobUrl) return;
    const a = document.createElement("a");
    a.href = pdfBlobUrl;
    a.download = downloadFilename || `${docNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 min-h-[calc(100vh-80px)] flex flex-col gap-5 text-zinc-100">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div className="space-y-1">
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-bold text-white">{fieldLabel} Print Studio</h1>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 border border-white/[0.08]">
              {docNumber}
            </span>
            {docMeta?.status && (
              <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                {docMeta.status}
              </span>
            )}
            {docVersion && (
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                v{docVersion} · API {apiVersion}
              </span>
            )}
          </div>
          {docMeta?.party_name || docMeta?.customer_name || docMeta?.client_name ? (
            <p className="text-xs text-zinc-400">
              Party: <span className="text-zinc-200">{docMeta.party_name || docMeta.customer_name || docMeta.client_name}</span>
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {perms?.can_manage_templates && (
            <Link
              href="/settings/templates"
              className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Template &amp; Role Settings</span>
            </Link>
          )}
          {pdfBlobUrl && (
            <>
              <button
                type="button"
                onClick={() => {
                  const iframe = document.querySelector('iframe[title="Standalone PDF Preview"]') as HTMLIFrameElement;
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
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5 transition"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/[0.08] text-xs font-medium text-zinc-100 flex items-center gap-1.5 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {initLoading ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 py-20 text-zinc-400">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
          <span className="text-xs">Loading {fieldLabel} engine &amp; RBAC policy…</span>
        </div>
      ) : initError ? (
        <div className="flex-1 flex flex-col items-center justify-center py-20">
          <div className="max-w-md p-6 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-center space-y-2">
            <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
            <div className="text-sm font-semibold text-rose-200">Unable to Initialize Print Studio</div>
            <p className="text-xs text-rose-300/90">{initError}</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[72vh]">
          {/* Controls Column */}
          <div className="lg:col-span-4 bg-zinc-900/50 border border-white/[0.08] rounded-2xl p-4 flex flex-col overflow-hidden">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-950/70 border border-white/[0.06] mb-4 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("controls")}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition ${
                  activeTab === "controls" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-zinc-200"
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
                  activeTab === "vault" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Vault ({vaultVersions.length})</span>
              </button>
            </div>

            {activeTab === "controls" ? (
              <div className="flex-1 overflow-y-auto pr-1 space-y-5">
                <div className="space-y-2">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block">
                    {fieldLabel} Design Templates
                  </label>
                  {(options?.templates || []).map((tpl: PrintTemplateOption) => {
                    const active = selectedTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        disabled={rendering}
                        onClick={() => {
                          const nextPaper = tpl.papers.includes(selectedPaper) ? selectedPaper : tpl.papers[0] || "A4";
                          const nextSeal = tpl.supports_seal ? attachSeal : false;
                          const nextEstamp = tpl.supports_estamp ? attachEstamp : false;
                          const nextQr = tpl.supports_qr ? attachQr : false;
                          setSelectedTemplate(tpl.id);
                          setSelectedPaper(nextPaper);
                          setAttachSeal(nextSeal);
                          setAttachEstamp(nextEstamp);
                          setAttachQr(nextQr);
                          renderPdf({
                            template: tpl.id,
                            paper: nextPaper,
                            copy: selectedCopy,
                            seal: nextSeal,
                            estamp: nextEstamp,
                            qr: nextQr,
                          });
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition space-y-1 ${
                          active
                            ? "bg-zinc-800 border-emerald-500/50 text-white"
                            : "bg-zinc-950/60 border-white/[0.06] text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-zinc-100">{tpl.name}</span>
                          <span className="text-[10px] font-mono text-zinc-400">{tpl.papers.join("/")}</span>
                        </div>
                        <p className="text-[11px] text-zinc-400 line-clamp-2">{tpl.description}</p>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block mb-2">
                    Paper Size
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {availablePapers.map((p) => (
                      <button
                        key={p}
                        type="button"
                        disabled={rendering}
                        onClick={() => {
                          setSelectedPaper(p);
                          renderPdf({
                            template: selectedTemplate,
                            paper: p,
                            copy: selectedCopy,
                            seal: attachSeal,
                            estamp: attachEstamp,
                            qr: attachQr,
                          });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono border ${
                          selectedPaper === p
                            ? "bg-zinc-100 text-zinc-950 border-white"
                            : "bg-zinc-950/70 text-zinc-300 border-white/[0.08]"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                {isInvoice && (
                  <div>
                    <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block mb-2">
                      Statutory Copy Mode
                    </label>
                    <select
                      value={selectedCopy}
                      disabled={rendering}
                      onChange={(e) => {
                        const c = e.target.value;
                        setSelectedCopy(c);
                        renderPdf({
                          template: selectedTemplate,
                          paper: selectedPaper,
                          copy: c,
                          seal: attachSeal,
                          estamp: attachEstamp,
                          qr: attachQr,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-white/[0.08] text-xs text-zinc-100"
                    >
                      {(options?.copies || ["ORIGINAL", "DUPLICATE", "TRIPLICATE", "ALL_COPIES"]).map((c) => (
                        <option key={c} value={c}>
                          {COPY_LABELS[c] || c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="pt-2 border-t border-white/[0.06] space-y-2">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block">
                    Governance Overlays (Role: {perms?.role || "—"})
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] text-xs cursor-pointer">
                    <span className="flex items-center gap-2 text-zinc-200">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                      Company Seal
                    </span>
                    {!perms?.can_apply_seal ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <input
                        type="checkbox"
                        checked={attachSeal}
                        onChange={(e) => {
                          const v = e.target.checked;
                          setAttachSeal(v);
                          renderPdf({
                            template: selectedTemplate,
                            paper: selectedPaper,
                            copy: selectedCopy,
                            seal: v,
                            estamp: attachEstamp,
                            qr: attachQr,
                          });
                        }}
                      />
                    )}
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] text-xs cursor-pointer">
                    <span className="flex items-center gap-2 text-zinc-200">
                      <QrCode className="w-3.5 h-3.5 text-sky-400" />
                      Cryptographic QR
                    </span>
                    {!perms?.can_attach_qr ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <input
                        type="checkbox"
                        checked={attachQr}
                        onChange={(e) => {
                          const v = e.target.checked;
                          setAttachQr(v);
                          renderPdf({
                            template: selectedTemplate,
                            paper: selectedPaper,
                            copy: selectedCopy,
                            seal: attachSeal,
                            estamp: attachEstamp,
                            qr: v,
                          });
                        }}
                      />
                    )}
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] text-xs cursor-pointer">
                    <span className="flex items-center gap-2 text-zinc-200">
                      <Stamp className="w-3.5 h-3.5 text-amber-400" />
                      Statutory e-Stamp Cover
                    </span>
                    {!perms?.can_apply_estamp ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <input
                        type="checkbox"
                        checked={attachEstamp}
                        onChange={(e) => {
                          const v = e.target.checked;
                          setAttachEstamp(v);
                          renderPdf({
                            template: selectedTemplate,
                            paper: selectedPaper,
                            copy: selectedCopy,
                            seal: attachSeal,
                            estamp: v,
                            qr: attachQr,
                          });
                        }}
                      />
                    )}
                  </label>
                </div>

                {sha256Hash && (
                  <div className="p-3 rounded-xl bg-zinc-950/80 border border-white/[0.08] space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between text-emerald-400 font-semibold">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        Vault Sealed ({generatedRole || perms?.role})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(sha256Hash);
                          setCopiedHash(true);
                          setTimeout(() => setCopiedHash(false), 1800);
                        }}
                        className="text-zinc-400 hover:text-white flex items-center gap-1"
                      >
                        {copiedHash ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedHash ? "Copied" : "SHA"}</span>
                      </button>
                    </div>
                    {vaultPath && <div className="font-mono text-[10px] text-zinc-400 break-all">{vaultPath}</div>}
                    <div className="font-mono text-[10px] text-zinc-300 break-all">{sha256Hash}</div>
                    {verificationToken && (
                      <a
                        href={`/verify/${verificationToken}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 pt-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Verify Authenticity</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {vaultVersions.length === 0 && (
                  <div className="p-4 rounded-xl bg-zinc-950/60 border border-white/[0.06] text-xs text-zinc-400 text-center">
                    No Vault history yet.
                  </div>
                )}
                {vaultVersions.map((att) => (
                  <div key={att.id} className="p-3 rounded-xl bg-zinc-950/60 border border-white/[0.07] space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-white">v{att.version}</span>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {att.template_id} · {att.paper_size}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-300 truncate">{att.file_name}</div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const { url } = await api.downloadVaultAttachmentBlob(att.id);
                          setPdfBlobUrl((prev) => {
                            if (prev) URL.revokeObjectURL(prev);
                            return url;
                          });
                          setActiveTab("controls");
                        }}
                        className="flex-1 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] flex items-center justify-center gap-1"
                      >
                        <Eye className="w-3 h-3" /> Preview
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const { url } = await api.downloadVaultAttachmentBlob(att.id);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = att.file_name;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          setTimeout(() => URL.revokeObjectURL(url), 5000);
                        }}
                        className="flex-1 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] flex items-center justify-center gap-1"
                      >
                        <Download className="w-3 h-3" /> Save
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={rendering || perms?.can_print === false}
              onClick={() =>
                renderPdf({
                  template: selectedTemplate,
                  paper: selectedPaper,
                  copy: selectedCopy,
                  seal: attachSeal,
                  estamp: attachEstamp,
                  qr: attachQr,
                })
              }
              className="mt-3 w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {rendering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
              <span>{rendering ? "Rendering…" : "Re-render & Archive Version"}</span>
            </button>
          </div>

          {/* Real PDF Frame Column */}
          <div className="lg:col-span-8 bg-zinc-900/60 border border-white/[0.08] rounded-2xl overflow-hidden flex items-center justify-center p-3 min-h-[70vh]">
            {rendering && !pdfBlobUrl ? (
              <div className="flex flex-col items-center gap-3 text-zinc-400">
                <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
                <span className="text-xs">Rendering real vector PDF…</span>
              </div>
            ) : renderError && !pdfBlobUrl ? (
              <div className="max-w-md p-5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-center space-y-2">
                <AlertCircle className="w-7 h-7 text-rose-400 mx-auto" />
                <p className="text-xs text-rose-200">{renderError}</p>
              </div>
            ) : pdfBlobUrl ? (
              <iframe
                src={`${pdfBlobUrl}#toolbar=0&navpanes=0`}
                title="Standalone PDF Preview"
                className="w-full h-full min-h-[68vh] rounded-xl border-0 bg-zinc-950"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-zinc-500">
                <FileText className="w-10 h-10" />
                <span className="text-xs">No PDF rendered</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
