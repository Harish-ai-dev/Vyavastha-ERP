"use client";

import React, { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  Sparkles,
  X,
  Send,
  Loader2,
  Copy,
  Check,
  Bot,
  ShieldCheck,
} from "lucide-react";
import api from "@/api/client";
import { useAiAssist } from "@/hooks/useAiAssist";

interface Message {
  id: string;
  sender: "user" | "assistant";
  text: string;
  timestamp: string;
}

export function CopilotDrawer() {
  const pathname = usePathname();
  const { isAiEnabled, isOnline, activeModel, activeModelSize } = useAiAssist();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      sender: "assistant",
      text: "Hello! I am nomo ai (Vedavakya AI Commercial Dept), your local quotation and catalog intelligence running with zero system load. How can I assist with your quotation, scopes of work, or commercial writing today?",
      timestamp: "Now",
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Keyboard shortcut Ctrl+J / Cmd+J
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Event listener for Topbar trigger button
  useEffect(() => {
    const handleTrigger = () => setIsOpen(true);
    window.addEventListener("open-ai-copilot", handleTrigger);
    return () => window.removeEventListener("open-ai-copilot", handleTrigger);
  }, []);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  const handleSend = async (customPrompt?: string) => {
    const queryText = (customPrompt || input).trim();
    if (!queryText || loading) return;

    const userMsg: Message = {
      id: Math.random().toString(),
      sender: "user",
      text: queryText,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const erpContext = {
        pathname,
        hint: pathname.includes("quotations")
          ? "Active in Quotation Module"
          : pathname.includes("items")
          ? "Active in Product Catalog"
          : "General ERP Workspace",
      };

      const res = await api.copilotChat(queryText, erpContext);
      const assistantMsg: Message = {
        id: Math.random().toString(),
        sender: "assistant",
        text: res.reply || "No response received.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(),
          sender: "assistant",
          text: "Local AI engine is offline. Start Ollama with `ollama run qwen2.5:0.5b` or any model to enable local assistance.",
          timestamp: "Offline",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!isAiEnabled) return null;

  return (
    <>
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/20 backdrop-blur-[2px] transition-opacity"
        />
      )}

      <div
        className={`fixed top-0 right-0 z-50 h-full w-full max-w-md bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-l border-slate-200/80 dark:border-slate-800/80 shadow-2xl flex flex-col transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  nomo ai
                </h2>
                <span className="text-[10px] text-slate-400 font-normal">
                  (Vedavakya AI Dept)
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOnline ? "bg-emerald-500" : "bg-amber-400"
                  }`}
                  title={isOnline ? "Ollama Online" : "Ollama Offline / Standby"}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                {activeModel || "Auto Model"} ({activeModelSize || "Local"}) • Zero Cloud Egress
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Close Drawer (Ctrl+J / Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Action Chips */}
        <div className="flex items-center gap-1.5 p-2.5 border-b border-slate-200/40 dark:border-slate-800/40 overflow-x-auto text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50/30 dark:bg-slate-800/20">
          <button
            onClick={() => handleSend("Draft a concise 5-point Scope of Work for this quotation")}
            className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-500/50 hover:text-emerald-600 shrink-0 transition-colors"
          >
            ✨ Draft SOW
          </button>
          <button
            onClick={() => handleSend("Write a formal commercial quotation subject line")}
            className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-500/50 hover:text-emerald-600 shrink-0 transition-colors"
          >
            📄 Formal Subject
          </button>
          <button
            onClick={() => handleSend("Summarize standard payment terms: 50% advance and 50% delivery")}
            className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-500/50 hover:text-emerald-600 shrink-0 transition-colors"
          >
            💵 Payment Terms
          </button>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 p-4 space-y-3.5 overflow-y-auto">
          {messages.map((msg) => {
            const isMe = msg.sender === "user";
            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${isMe ? "justify-end" : "justify-start"}`}
              >
                {!isMe && (
                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`group relative max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isMe
                      ? "bg-emerald-600 text-white rounded-br-xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-xs"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                  <div className="flex items-center justify-between gap-3 mt-1.5 opacity-60 text-[10px]">
                    <span>{msg.timestamp}</span>
                    {!isMe && (
                      <button
                        onClick={() => handleCopy(msg.text, msg.id)}
                        className="hover:opacity-100 transition-opacity"
                        title="Copy to clipboard"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
              <span>Thinking with zero system load...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Footer */}
        <div className="p-3 border-t border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/50">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask nomo ai Copilot..."
              disabled={loading}
              className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
          <div className="flex items-center justify-between mt-2 text-[10px] text-slate-400">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-500" /> 100% Local • Zero Cloud Egress
            </span>
            <span>Shortcut: ⌘J / Ctrl+J</span>
          </div>
        </div>
      </div>
    </>
  );
}
