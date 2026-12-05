"use client";

import React, { useState } from "react";
import { Sparkles, Loader2, AlertCircle } from "lucide-react";
import { useAiAssist, TextVariations } from "@/hooks/useAiAssist";
import { VariationPopover } from "./VariationPopover";

interface SparkleButtonProps {
  value: string;
  fieldType?: "item_name" | "subject" | "sow" | "terms";
  onApply: (refinedText: string) => void;
  className?: string;
  title?: string;
}

export function SparkleButton({
  value,
  fieldType = "item_name",
  onApply,
  className = "",
  title = "AI+ Writing Styles",
}: SparkleButtonProps) {
  const { getVariations, isAiEnabled, isOnline, activeModel } = useAiAssist();
  const [loading, setLoading] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [variations, setVariations] = useState<TextVariations | null>(null);

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const trimmed = value?.trim();
    if (!trimmed) return;

    setLoading(true);
    setPopoverOpen(true);

    try {
      const res = await getVariations(trimmed, fieldType);
      setVariations(res);
    } catch (err) {
      console.warn("nomo ai variation error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (selectedText: string) => {
    onApply(selectedText);
    setPopoverOpen(false);
  };

  if (!isAiEnabled) {
    // If AI is completely switched off, return null for clean manual UI
    return null;
  }

  const tooltipText = isOnline
    ? `${title} (${activeModel || "nomo ai"})`
    : "AI+ Offline (Click for quick fallback)";

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={loading || !value?.trim()}
        title={tooltipText}
        aria-label={tooltipText}
        className={`inline-flex items-center justify-center p-1.5 rounded-lg active:scale-95 transition-all disabled:opacity-30 disabled:pointer-events-none ${
          isOnline
            ? "text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-500/10"
            : "text-slate-400 hover:text-amber-500 hover:bg-amber-500/10"
        } ${className}`}
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Sparkles className="w-3.5 h-3.5 transition-transform group-hover:scale-110" />
        )}
      </button>

      <VariationPopover
        isOpen={popoverOpen}
        variations={variations}
        loading={loading}
        title={title}
        onSelect={handleSelect}
        onClose={() => setPopoverOpen(false)}
      />
    </>
  );
}
