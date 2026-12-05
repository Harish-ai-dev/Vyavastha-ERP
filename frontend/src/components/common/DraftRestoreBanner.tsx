"use client";

import React from "react";
import { History, Check, Trash2 } from "lucide-react";

interface DraftRestoreBannerProps {
  hasDraft: boolean;
  draftTimestamp: string | null;
  onRestore: () => void;
  onDiscard: () => void;
  documentType?: string;
}

export function DraftRestoreBanner({
  hasDraft,
  draftTimestamp,
  onRestore,
  onDiscard,
  documentType = "document",
}: DraftRestoreBannerProps) {
  if (!hasDraft) return null;

  return (
    <div className="mb-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 sm:px-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="flex items-center gap-2.5">
        <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
          <History size={16} />
        </span>
        <div className="text-xs sm:text-sm">
          <span className="font-semibold text-white">Unsaved draft detected</span>
          <span className="text-amber-200/80 ml-1.5">
            (auto-saved {draftTimestamp ? `around ${draftTimestamp}` : "in your previous session"})
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
        <button
          type="button"
          onClick={onRestore}
          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
        >
          <Check size={14} />
          <span>Restore Draft</span>
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 size={13} />
          <span>Discard</span>
        </button>
      </div>
    </div>
  );
}
