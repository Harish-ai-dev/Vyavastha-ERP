"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, ShieldCheck, Database, FileSpreadsheet, Lock } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandLogo";
import type { LegalModalType } from "./legal-disclosure-modal";

interface ShowcaseSlide {
  id: string;
  title: string;
  description: string;
  actionLabel: string;
  modalType: Exclude<LegalModalType, null>;
  diagram: "identity" | "ledger" | "isolation";
}

const SLIDES: ShowcaseSlide[] = [
  {
    id: "identity",
    title: "Local Encrypted Workspace",
    description:
      "Hardware-sealed session tokens and tenant-isolated PostgreSQL schemas protect every login without cloud telemetry.",
    actionLabel: "Security Architecture",
    modalType: "security",
    diagram: "identity",
  },
  {
    id: "ledger",
    title: "Balanced GST & Ledger Flow",
    description:
      "Double-entry general ledger, statutory GST invoicing, and document workflows stay synchronized across every branch.",
    actionLabel: "Compliance Standard",
    modalType: "compliance",
    diagram: "ledger",
  },
  {
    id: "isolation",
    title: "Dedicated Tenant Residency",
    description:
      "Strict session-scoped database boundaries and rolling local backup snapshots keep company data fully under your control.",
    actionLabel: "Privacy Policy",
    modalType: "privacy",
    diagram: "isolation",
  },
];

function SlideDiagram({ kind }: { kind: ShowcaseSlide["diagram"] }) {
  if (kind === "identity") {
    return (
      <div className="relative flex flex-col items-center justify-center py-4 select-none" aria-hidden="true">
        <div className="relative flex items-center justify-center mb-5">
          <div className="size-24 rounded-full bg-primary/10 border border-primary/25 flex items-center justify-center shadow-inner">
            <BrandMark size={48} />
          </div>
          <div className="absolute -bottom-1.5 -right-1.5 size-8 rounded-full bg-card border border-border flex items-center justify-center shadow-sm">
            <Lock className="size-3.5 text-success" />
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground shadow-2xs">
            <ShieldCheck className="size-3.5 text-primary" />
            Identity
          </span>
          <span className="h-px w-5 bg-primary/60" />
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground shadow-2xs">
            <Lock className="size-3.5 text-success" />
            Session
          </span>
          <span className="h-px w-5 border-t border-dashed border-border" />
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground shadow-2xs">
            <Database className="size-3.5 text-primary" />
            Vault
          </span>
        </div>
      </div>
    );
  }

  if (kind === "ledger") {
    return (
      <div className="relative flex flex-col items-center justify-center py-4 select-none" aria-hidden="true">
        <div className="size-24 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center mb-5 shadow-inner">
          <FileSpreadsheet className="size-10 text-primary" strokeWidth={1.6} />
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
          <span className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground">Quotes</span>
          <span className="h-px w-5 bg-primary/60" />
          <span className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground">Invoices</span>
          <span className="h-px w-5 bg-primary/60" />
          <span className="rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1.5 text-primary font-semibold">GL</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-center justify-center py-4 select-none" aria-hidden="true">
      <div className="size-24 rounded-2xl bg-success/10 border border-success/25 flex items-center justify-center mb-5 shadow-inner">
        <Database className="size-10 text-success" strokeWidth={1.6} />
      </div>
      <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
        <span className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground">Tenant RLS</span>
        <span className="h-px w-5 bg-success/60" />
        <span className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground">PostgreSQL</span>
        <span className="h-px w-5 bg-border" />
        <span className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground">Backups</span>
      </div>
    </div>
  );
}

export function LoginShowcase({
  onOpenLegal,
}: {
  onOpenLegal: (type: LegalModalType) => void;
}) {
  const [index, setIndex] = useState(0);
  const active = SLIDES[index];

  const handlePrev = () => setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  const handleNext = () => setIndex((prev) => (prev + 1) % SLIDES.length);

  return (
    <div className="relative flex flex-col items-center justify-between h-full w-full text-center">
      {/* Subtle top badge matching brand context */}
      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1 text-[11px] font-medium text-muted-foreground">
        <span className="size-2 rounded-full bg-success shrink-0" aria-hidden="true" />
        <span>Zero Cloud Dependencies</span>
      </div>

      {/* Center diagram + left/right carousel arrows matching reference layout */}
      <div className="w-full my-auto py-6">
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous architecture highlight"
            className="size-11 rounded-full border border-border bg-card/90 text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-card flex items-center justify-center transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 cursor-pointer shrink-0"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>

          <div className="flex-1 min-w-0 px-2">
            <SlideDiagram kind={active.diagram} />
          </div>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Next architecture highlight"
            className="size-11 rounded-full border border-border bg-card/90 text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-card flex items-center justify-center transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 cursor-pointer shrink-0"
          >
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>

        <h2 className="text-lg font-semibold tracking-tight text-foreground text-balance mt-2">
          {active.title}
        </h2>
        <p className="text-xs text-muted-foreground leading-relaxed max-w-xs mx-auto mt-2 text-pretty">
          {active.description}
        </p>

        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => onOpenLegal(active.modalType)}
            className="min-h-11 px-5 rounded-xl bg-primary/15 hover:bg-primary/25 text-primary border border-primary/25 text-xs font-semibold transition-[background-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 cursor-pointer"
          >
            {active.actionLabel}
          </button>
        </div>
      </div>

      {/* Carousel dots */}
      <div className="flex items-center gap-0.5 pt-1" role="tablist" aria-label="Architecture slides">
        {SLIDES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={idx === index}
            aria-label={`Show ${s.title}`}
            onClick={() => setIndex(idx)}
            className="min-w-11 min-h-11 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-full"
          >
            <span
              className={`h-1.5 rounded-full transition-all duration-200 ${
                idx === index ? "w-5 bg-primary" : "w-1.5 bg-border hover:bg-muted-foreground"
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
