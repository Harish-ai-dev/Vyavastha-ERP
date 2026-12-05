"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface AutoDraftOptions<T> {
  key: string;
  currentState: T;
  isEdit?: boolean;
  isDirty?: boolean;
  onRestore: (draft: T) => void;
  debounceMs?: number;
}

export function useAutoDraft<T>({
  key,
  currentState,
  isEdit = false,
  isDirty = true,
  onRestore,
  debounceMs = 1200,
}: AutoDraftOptions<T>) {
  const [hasDraft, setHasDraft] = useState(false);
  const [draftTimestamp, setDraftTimestamp] = useState<string | null>(null);
  const [lastAutoSaved, setLastAutoSaved] = useState<Date | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const initialCheckDone = useRef(false);

  const storageKey = `vyavastha_draft_${key}`;

  // 1. Initial check for unsaved draft on mount (only for new documents, not editing existing)
  useEffect(() => {
    if (initialCheckDone.current || isEdit || typeof window === "undefined") return;
    initialCheckDone.current = true;

    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.data) {
          setHasDraft(true);
          setDraftTimestamp(parsed.savedAt ? new Date(parsed.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "earlier");
        }
      }
    } catch (e) {
      console.warn("Failed to inspect auto-draft from storage:", e);
    }
  }, [storageKey, isEdit]);

  // 2. Debounced auto-save on state change
  useEffect(() => {
    if (isEdit || typeof window === "undefined" || !isDirty) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      try {
        const payload = {
          data: currentState,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(storageKey, JSON.stringify(payload));
        setLastAutoSaved(new Date());
      } catch (e) {
        console.warn("Auto-draft write failed:", e);
      }
    }, debounceMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [currentState, storageKey, isEdit, isDirty, debounceMs]);

  // 3. User actions
  const restoreDraft = useCallback(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data) {
          onRestore(parsed.data);
          setHasDraft(false);
        }
      }
    } catch (e) {
      console.error("Failed to restore draft:", e);
    }
  }, [storageKey, onRestore]);

  const discardDraft = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
      setHasDraft(false);
      setDraftTimestamp(null);
    } catch (e) {}
  }, [storageKey]);

  const clearDraftOnSave = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
      setHasDraft(false);
      setDraftTimestamp(null);
      setLastAutoSaved(null);
    } catch (e) {}
  }, [storageKey]);

  return {
    hasDraft,
    draftTimestamp,
    lastAutoSaved,
    restoreDraft,
    discardDraft,
    clearDraftOnSave,
  };
}
