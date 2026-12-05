"use client";

import React, { useState, useRef, useEffect } from "react";
import { Sparkles, ChevronDown, RefreshCw, Cpu, Check, ShieldCheck, Power } from "lucide-react";
import { useAiAssist } from "@/hooks/useAiAssist";

export function AiStatusPill() {
  const {
    isAiEnabled,
    isOnline,
    displayStatus,
    activeModel,
    activeModelSize,
    selectedModel,
    modelsList,
    smallestModel,
    toggleAi,
    changeModel,
    checkStatus,
  } = useAiAssist();

  const [isOpen, setIsOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Close popover when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await checkStatus();
    setRefreshing(false);
  };

  const handleOpenCopilot = () => {
    setIsOpen(false);
    window.dispatchEvent(new Event("open-ai-copilot"));
  };

  return (
    <div className="relative inline-block" ref={popoverRef}>
      {/* Topbar Pill: User requested format "AI+ : <status>" */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        title="nomo ai status & settings"
        aria-label="nomo ai status"
        className={`h-9 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none select-none ${
          !isAiEnabled
            ? "border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-800/80 text-slate-400"
            : isOnline
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15"
            : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/15"
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            !isAiEnabled
              ? "bg-slate-400"
              : isOnline
              ? "bg-emerald-500 animate-pulse"
              : "bg-amber-500"
          }`}
        />
        <Sparkles size={13} className="shrink-0" />
        <span className="font-semibold">{displayStatus}</span>
        {isOnline && activeModel && (
          <span className="hidden md:inline-block text-[11px] opacity-75 truncate max-w-[110px]">
            ({activeModel.split(":")[0]})
          </span>
        )}
        <ChevronDown size={11} className="opacity-50 shrink-0 ml-0.5" />
      </button>

      {/* Liquid Glass Quick-Settings Popover */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 p-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 shadow-2xl z-50 text-xs animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-200/60 dark:border-slate-800/60">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Sparkles size={14} />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white">nomo ai Engine</h4>
                <p className="text-[10px] text-slate-400">Sub-1B Zero-Load Local AI</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              title="Rescan Ollama models"
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
            >
              <RefreshCw size={12} className={refreshing ? "animate-spin text-emerald-500" : ""} />
            </button>
          </div>

          {/* Master Toggle */}
          <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 mb-3">
            <span className="font-medium text-slate-700 dark:text-slate-200">AI Features</span>
            <button
              type="button"
              onClick={() => toggleAi()}
              className={`w-10 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                isAiEnabled ? "bg-emerald-600 justify-end" : "bg-slate-300 dark:bg-slate-700 justify-start"
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
            </button>
          </div>

          {/* Model Selector (Auto Lowest Size) */}
          <div className="space-y-1.5 mb-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Model Selection:</span>
              {isOnline && activeModelSize && (
                <span className="font-mono text-emerald-600 dark:text-emerald-400 text-[10px]">
                  Footprint: {activeModelSize}
                </span>
              )}
            </div>

            <select
              value={selectedModel}
              onChange={(e) => changeModel(e.target.value)}
              disabled={!isAiEnabled || !isOnline}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-50"
            >
              <option value="auto">
                ⚡ Auto: Lowest Size ({smallestModel || "Detecting..."})
              </option>
              {modelsList.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name} ({m.size_formatted}
                  {m.is_smallest ? " — Smallest" : ""})
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-400">
              {modelsList.length > 0
                ? `${modelsList.length} local Ollama model(s) detected.`
                : "No models detected. Run `ollama run qwen2.5:0.5b`."}
            </p>
          </div>

          {/* Actions */}
          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={handleOpenCopilot}
              className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Open Copilot</span>
              <kbd className="text-[9px] font-mono px-1 py-0.2 rounded bg-slate-100 dark:bg-slate-800 border">
                ⌘J
              </kbd>
            </button>
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <ShieldCheck size={11} className="text-emerald-500" /> 100% Local
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
