"use client";

import React, { useEffect, useState } from "react";
import { Sparkles, Check, X, Shield, ArrowRight } from "lucide-react";
import { TextVariations } from "@/hooks/useAiAssist";

interface VariationPopoverProps {
  isOpen: boolean;
  variations: TextVariations | null;
  loading?: boolean;
  onSelect: (value: string) => void;
  onClose: () => void;
  title?: string;
}

export function VariationPopover({
  isOpen,
  variations,
  loading = false,
  onSelect,
  onClose,
  title = "Choose Writing Style",
}: VariationPopoverProps) {
  const [selectedIndex, setSelectedIndex] = useState<number>(2); // Default to Professional (#3, 0-indexed: 2)

  const options = variations
    ? [
        {
          key: "1",
          label: "Original",
          desc: "Exactly what you typed",
          badge: "Default",
          value: variations.original,
        },
        {
          key: "2",
          label: "Simple & Clean",
          desc: "Concise, minimalist standard",
          badge: "Minimal",
          value: variations.simple,
        },
        {
          key: "3",
          label: "Professional Vibes",
          desc: "Executive B2B commercial wording",
          badge: "Recommended",
          value: variations.professional,
        },
        {
          key: "4",
          label: "Enhanced & Technical",
          desc: "Expanded with full specifications",
          badge: "Detailed",
          value: variations.enhanced,
        },
      ]
    : [];

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "1" && options[0]?.value) {
        e.preventDefault();
        onSelect(options[0].value);
      } else if (e.key === "2" && options[1]?.value) {
        e.preventDefault();
        onSelect(options[1].value);
      } else if (e.key === "3" && options[2]?.value) {
        e.preventDefault();
        onSelect(options[2].value);
      } else if (e.key === "4" && options[3]?.value) {
        e.preventDefault();
        onSelect(options[3].value);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < options.length - 1 ? prev + 1 : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : options.length - 1));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (options[selectedIndex]?.value) {
          onSelect(options[selectedIndex].value);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, options, selectedIndex, onSelect, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm animate-in fade-in duration-150">
      <div 
        className="w-full max-w-xl overflow-hidden border shadow-2xl rounded-2xl bg-white/95 dark:bg-slate-900/95 border-slate-200/80 dark:border-slate-800/80 backdrop-blur-xl animate-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h3>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
              nomo ai
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 transition-colors rounded-lg hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Keep Original (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 space-y-2.5 max-h-[70vh] overflow-y-auto">
          {loading ? (
            <div className="py-12 text-center space-y-3">
              <div className="inline-flex p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 animate-pulse">
                <Sparkles className="w-6 h-6 animate-spin" />
              </div>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Generating variations with zero system load...
              </p>
              <p className="text-xs text-slate-400">
                Running locally via nomo ai on 2 CPU cores
              </p>
            </div>
          ) : (
            options.map((opt, idx) => {
              const isSelected = selectedIndex === idx;
              const isRecommended = opt.key === "3";
              return (
                <div
                  key={opt.key}
                  onClick={() => onSelect(opt.value)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`group relative flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? "bg-emerald-500/5 border-emerald-500/50 dark:border-emerald-500/40 ring-1 ring-emerald-500/20"
                      : "bg-slate-50/60 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-800/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/80"
                  }`}
                >
                  <div
                    className={`flex items-center justify-center w-6 h-6 text-xs font-semibold rounded-md border shrink-0 transition-colors ${
                      isSelected
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                        : "bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {opt.key}
                  </div>

                  <div className="flex-1 min-w-0 pr-2">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {opt.label}
                      </span>
                      {opt.badge && (
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                            isRecommended
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold"
                              : "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100 break-words">
                      {opt.value || <span className="italic text-slate-400">Empty</span>}
                    </p>
                  </div>

                  <div className="self-center shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-emerald-600 dark:text-emerald-400">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/50 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-800 border rounded shadow-xs">
                1
              </kbd>{" "}
              to{" "}
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-800 border rounded shadow-xs">
                4
              </kbd>{" "}
              quick select
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="hidden sm:inline">
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-800 border rounded shadow-xs">
                Enter
              </kbd>{" "}
              apply
            </span>
          </div>
          <button
            onClick={onClose}
            className="font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          >
            Keep Original (Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
