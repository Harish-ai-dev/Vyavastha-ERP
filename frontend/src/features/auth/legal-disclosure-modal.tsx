"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ShieldCheck, Lock, FileText, CheckCircle2 } from "lucide-react";

export type LegalModalType = "security" | "compliance" | "terms" | "privacy" | null;

const LEGAL_CONTENT: Record<NonNullable<LegalModalType>, {
  title: string;
  badge: string;
  icon: typeof ShieldCheck;
  sections: { heading: string; body: string }[];
}> = {
  security: {
    title: "Enterprise Security Architecture",
    badge: "Hardware Sealed & PostgreSQL 18 Guarded",
    icon: Lock,
    sections: [
      {
        heading: "Nomo Framework & Cryptographic Privacy Seals",
        body: "All tenant transactions, super-user sessions, and API tokens are cryptographically signed using ES256 and HMAC-SHA256 seals. Zero-trust token validation ensures requests cannot be spoofed or forged.",
      },
      {
        heading: "Native PostgreSQL Isolation (Zero SQLite)",
        body: "Tenant data is completely segregated at the database session layer via PostgreSQL transaction-scoped session configuration (set_config('app.tenant_id')). No fallback file databases exist, preventing data leakages across clients.",
      },
      {
        heading: "Automated Backup & Disaster Recovery",
        body: "PostgreSQL databases are automatically snapshotted on startup into storage/backups/ with a 10-backup rolling window. Point-in-time recovery ensures business continuity under all operational conditions.",
      },
    ],
  },
  compliance: {
    title: "Regulatory & Compliance Standards",
    badge: "SOC 2 Type II & GST e-Invoice Ready",
    icon: CheckCircle2,
    sections: [
      {
        heading: "Autonomous Double-Entry Accounting",
        body: "Ledger entries follow immutable mathematical balancing rules. Every journal entry enforces balanced debit and credit legs, ensuring compliance with international financial reporting standards.",
      },
      {
        heading: "Statutory GST & E-Invoicing Specifications",
        body: "Invoicing and quotation engines generate compliant Tax Invoices conforming to statutory guidelines with verified GSTIN, SAC/HSN codes, and reverse charge mechanisms.",
      },
      {
        heading: "Audit Trail Integrity",
        body: "All critical CRUD actions, user logins, and configuration changes generate immutable audit log records with UTC timestamps, IP traces, and tenant identifiers.",
      },
    ],
  },
  terms: {
    title: "Enterprise Terms of Service",
    badge: "Vyavastha Multi-Tenant Licensing",
    icon: FileText,
    sections: [
      {
        heading: "Authorized Tenant Licensing",
        body: "Access to the Vyavastha ERP platform is governed by hardware-bound cryptographic activation keys generated via the central KeyGen engine. Keys cannot be transferred or spoofed across unauthorized nodes.",
      },
      {
        heading: "Service Availability & Dedicated Processing",
        body: "The platform delivers dedicated high-performance operations with zero telemetry overhead, optimized Next.js 16 frontends, and low-latency FastAPI endpoints.",
      },
      {
        heading: "Tenant Responsibility & Administration",
        body: "Root administrators hold complete governance over their provisioned tenant users, role hierarchies, and ledger journal authorizations.",
      },
    ],
  },
  privacy: {
    title: "Data Privacy & Residency Policy",
    badge: "100% Private, Zero External Telemetry",
    icon: ShieldCheck,
    sections: [
      {
        heading: "Zero Third-Party Data Transmission",
        body: "Vyavastha operates in a self-hosted or dedicated cloud architecture. Your company data, employee credentials, invoices, and accounting balances are never shared or transmitted to external advertising or analytics networks.",
      },
      {
        heading: "Tenant Directory & Storage Partitioning",
        body: "Generated PDF quotations, booklets, and sales invoices are strictly sharded into tenant-isolated directory paths (storage/output/{company}/) with path-traversal prevention.",
      },
      {
        heading: "Encryption in Transit & At Rest",
        body: "All client communication occurs over HTTPS/TLS, and database persistence is protected with industry-standard PostgreSQL encryption controls.",
      },
    ],
  },
};

export function LegalDisclosureModal({
  type,
  onClose,
}: {
  type: LegalModalType;
  onClose: () => void;
}) {
  if (!type) return null;

  const content = LEGAL_CONTENT[type];
  const Icon = content.icon;

  return (
    <Dialog open={!!type} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md sm:max-w-lg p-6 bg-card border border-border text-card-foreground rounded-2xl shadow-2xl">
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Icon className="size-5" aria-hidden="true" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-foreground">
                {content.title}
              </DialogTitle>
              <span className="inline-block text-[11px] font-semibold text-primary tracking-wide">
                {content.badge}
              </span>
            </div>
          </div>
          <DialogDescription className="text-xs text-muted-foreground pt-1">
            Official technical disclosure and verification standard for Vyavastha ERP.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-3 max-h-[60vh] overflow-y-auto pr-1 text-xs leading-relaxed text-muted-foreground overscroll-contain">
          {content.sections.map((sec, idx) => (
            <div key={idx} className="p-3.5 rounded-xl bg-secondary/50 border border-border">
              <h4 className="font-semibold text-foreground mb-1 flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
                {sec.heading}
              </h4>
              <p className="text-muted-foreground text-xs leading-normal">
                {sec.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 pt-3 border-t border-border flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 px-5 text-xs font-semibold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            Understood
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
