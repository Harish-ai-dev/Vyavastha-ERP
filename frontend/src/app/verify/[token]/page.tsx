"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { BrandLogo } from "@/components/brand/BrandLogo";
import {
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  FileText,
  Building2,
  UserCheck,
  Calendar,
  Hash,
  Lock
} from "lucide-react";

interface VerificationData {
  is_valid: boolean;
  verification_token: string;
  document_type: string;
  document_id: string;
  document_number: string;
  document_date: string;
  grand_total: string;
  issuer_name: string;
  issuer_gstin?: string | null;
  signer_name: string;
  signer_designation: string;
  signed_at: string;
  sha256_hash: string;
  verification_url: string;
}

export default function DocumentVerificationPage() {
  const params = useParams();
  const token = (params?.token as string) || "";

  const [loading, setLoading] = useState(Boolean(token));
  const [data, setData] = useState<VerificationData | null>(null);
  const [error, setError] = useState<string | null>(token ? null : "No verification token provided");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;

    let isMounted = true;

    fetch(`/api/v1/verify/${encodeURIComponent(token)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          const msg = errData?.detail || errData?.title || `Verification failed (${res.status})`;
          throw new Error(msg);
        }
        return res.json();
      })
      .then((json: VerificationData) => {
        if (isMounted) {
          setData(json);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to verify document signature.");
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [token]);

  const handleCopyHash = () => {
    if (!data?.sha256_hash) return;
    navigator.clipboard.writeText(data.sha256_hash);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fmtCurrency = (val: string | number) => {
    const num = parseFloat(String(val || "0"));
    if (isNaN(num)) return "₹0.00";
    return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const fmtDate = (isoStr: string) => {
    if (!isoStr) return "—";
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;
      return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col justify-between selection:bg-zinc-800 selection:text-white">
      {/* Top Header */}
      <header className="border-b border-white/[0.08] bg-zinc-900/60 backdrop-blur-md px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandLogo size={32} showBadge />
          <span className="hidden sm:inline text-xs font-medium text-zinc-400">
            · Trust &amp; Statutory Verification
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Lock className="w-3.5 h-3.5 text-emerald-400" />
          <span>Section 3A IT Act, 2000</span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-2xl">
          {loading && (
            <div className="bg-zinc-900/80 border border-white/[0.08] rounded-2xl p-12 text-center backdrop-blur-sm shadow-2xl">
              <div className="w-12 h-12 border-2 border-zinc-700 border-t-zinc-200 rounded-full animate-spin mx-auto mb-4" />
              <h2 className="text-lg font-medium text-zinc-200">Verifying Cryptographic Ledger...</h2>
              <p className="text-sm text-zinc-500 mt-1">Resolving SHA-256 seal against immutable audit records.</p>
            </div>
          )}

          {!loading && error && (
            <div className="bg-zinc-900/90 border border-rose-500/20 rounded-2xl p-8 backdrop-blur-sm shadow-2xl">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-rose-400 tracking-tight">Verification Unsuccessful</h2>
                  <p className="text-sm text-zinc-400 mt-0.5">The provided token does not match an authentic registered document.</p>
                </div>
              </div>

              <div className="bg-zinc-950/80 rounded-xl p-4 border border-white/[0.06] mb-6">
                <div className="text-xs text-zinc-500 uppercase tracking-wider mb-1">Reason</div>
                <div className="text-sm text-zinc-300 font-mono break-all">{error}</div>
              </div>

              <p className="text-xs text-zinc-500 leading-relaxed">
                If you believe this document is genuine, verify that the scanned QR code or URL parameters have not been truncated or altered.
              </p>
            </div>
          )}

          {!loading && data && data.is_valid && (
            <div className="bg-zinc-900/80 border border-white/[0.08] rounded-2xl p-6 sm:p-8 backdrop-blur-sm shadow-2xl space-y-6">
              {/* Authenticity Banner */}
              <div className="flex items-center justify-between pb-6 border-b border-white/[0.08]">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shadow-sm">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        Official & Authentic
                      </span>
                    </div>
                    <h1 className="text-xl font-semibold tracking-tight text-white mt-1">
                      {data.document_number}
                    </h1>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-zinc-400 uppercase tracking-wider">Grand Total</div>
                  <div className="text-xl font-semibold text-emerald-400 font-mono mt-0.5">
                    {fmtCurrency(data.grand_total)}
                  </div>
                </div>
              </div>

              {/* Document Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-zinc-950/60 rounded-xl p-4 border border-white/[0.06]">
                  <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
                    <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="uppercase tracking-wider">Issuing Entity</span>
                  </div>
                  <div className="text-sm font-medium text-white">{data.issuer_name}</div>
                  {data.issuer_gstin && (
                    <div className="text-xs text-zinc-400 font-mono mt-1">
                      GSTIN: {data.issuer_gstin}
                    </div>
                  )}
                </div>

                <div className="bg-zinc-950/60 rounded-xl p-4 border border-white/[0.06]">
                  <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
                    <FileText className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="uppercase tracking-wider">Document Type</span>
                  </div>
                  <div className="text-sm font-medium text-white">{data.document_type.replace(/_/g, " ")}</div>
                  <div className="text-xs text-zinc-400 mt-1">
                    Date: {data.document_date}
                  </div>
                </div>

                <div className="bg-zinc-950/60 rounded-xl p-4 border border-white/[0.06]">
                  <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
                    <UserCheck className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="uppercase tracking-wider">Authorized Signatory</span>
                  </div>
                  <div className="text-sm font-medium text-white">{data.signer_name}</div>
                  <div className="text-xs text-zinc-400 mt-1">{data.signer_designation}</div>
                </div>

                <div className="bg-zinc-950/60 rounded-xl p-4 border border-white/[0.06]">
                  <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
                    <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="uppercase tracking-wider">Timestamp of Seal</span>
                  </div>
                  <div className="text-sm font-medium text-white">{fmtDate(data.signed_at)}</div>
                  <div className="text-xs text-zinc-400 mt-1">Tamper-Proof Audit Record</div>
                </div>
              </div>

              {/* SHA-256 Digest Card */}
              <div className="bg-zinc-950/80 rounded-xl p-4 border border-white/[0.06]">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <Hash className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="uppercase tracking-wider">Document SHA-256 Digest</span>
                  </div>
                  <button
                    onClick={handleCopyHash}
                    className="flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 transition"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? "Copied" : "Copy Hash"}</span>
                  </button>
                </div>
                <div className="font-mono text-xs text-zinc-300 break-all bg-zinc-900/60 p-2.5 rounded border border-white/[0.04]">
                  {data.sha256_hash}
                </div>
              </div>

              {/* Statutory Disclaimer */}
              <div className="pt-2 text-xs text-zinc-500 leading-relaxed border-t border-white/[0.06]">
                This digital verification confirms that the referenced document was legally issued by the registered entity and sealed with an unalterable cryptographic digest in compliance with Rule 46 of the CGST Rules, 2017 and Section 3A of the Information Technology Act, 2000.
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] px-6 py-4 text-center text-xs text-zinc-500">
        Vyavastha Enterprise Security & Trust Platform • All Rights Reserved
      </footer>
    </div>
  );
}
