import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { SmartPickerItem, SmartPickerProps, SmartPickerPrefix } from './types';
import { fuzzyRankItems, ScoredItem } from './fuzzy';

const MAX_RECENTS = 5;

export interface UseSmartPickerReturn {
  query: string;
  setQuery: (q: string) => void;
  filteredItems: ScoredItem[];
  activeIndex: number;
  setActiveIndex: React.Dispatch<React.SetStateAction<number>>;
  isLoading: boolean;
  selectedSet: Set<string>;
  toggleSelect: (id: string, shiftKey?: boolean) => void;
  activePrefix: SmartPickerPrefix | null;
  recents: SmartPickerItem[];
  handleSelect: (item: SmartPickerItem) => void;
  handleKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  listRef: React.RefObject<HTMLDivElement | null>;
  inputRef: React.RefObject<HTMLInputElement | null>;
  lastSelectedIdxRef: React.MutableRefObject<number>;
}

const EMPTY_ARRAY: string[] = [];

function readRecentsFromStorage(recentsKey?: string): SmartPickerItem[] {
  if (typeof window === 'undefined' || !recentsKey) return [];
  try {
    const raw = localStorage.getItem(`smart_picker_recents_${recentsKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      icon: undefined,
      meta: typeof item.meta === 'string' ? item.meta : undefined,
    }));
  } catch {
    return [];
  }
}

export function useSmartPicker({
  isOpen,
  onClose,
  source,
  selection = 'single',
  recentsKey,
  selectedIds = EMPTY_ARRAY,
  onSelect,
  onMultiSelect,
  allowCustom,
  onCustomAdd,
  prefixes,
  initialQuery = '',
  isLoading: externalLoading = false,
  refreshKey,
  createAction,
  emptyAction,
}: SmartPickerProps): UseSmartPickerReturn {
  const [query, setQuery] = useState(initialQuery);
  const [activeIndex, setActiveIndex] = useState(0);
  const [asyncItems, setAsyncItems] = useState<SmartPickerItem[]>([]);
  const [internalLoading, setInternalLoading] = useState(false);
  const [selectedSet, setSelectedSet] = useState<Set<string>>(() => new Set(selectedIds));
  const [recents, setRecents] = useState<SmartPickerItem[]>(() => readRecentsFromStorage(recentsKey));

  const isLoading = Boolean(externalLoading || internalLoading);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastSelectedIdxRef = useRef<number>(0);

  // Sync selectedIds prop via Promise microtask (avoids sync setState in effect)
  const selectedIdsStr = selectedIds.join(',');
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setSelectedSet(new Set(selectedIds));
    });
    return () => {
      cancelled = true;
    };
  }, [selectedIdsStr]);

  // Reload Recents from localStorage asynchronously on open/key change
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setRecents(readRecentsFromStorage(recentsKey));
    });
    return () => {
      cancelled = true;
    };
  }, [recentsKey, isOpen, refreshKey]);

  // Save to Recents in localStorage
  const saveRecent = useCallback((item: SmartPickerItem) => {
    if (typeof window === 'undefined' || !recentsKey) return;
    try {
      const existingRaw = localStorage.getItem(`smart_picker_recents_${recentsKey}`);
      const existing: SmartPickerItem[] = existingRaw ? JSON.parse(existingRaw) : [];
      // Clean item: NEVER serialize JSX / React elements into localStorage
      const serializableItem: SmartPickerItem = {
        id: item.id,
        title: item.title,
        description: item.description,
        category: item.category,
        meta: typeof item.meta === 'string' ? item.meta : undefined,
        keywords: item.keywords,
        disabled: item.disabled,
        raw: typeof item.raw === 'object' && item.raw !== null && !React.isValidElement(item.raw) ? item.raw : undefined,
      };
      const filtered = existing.filter(r => r.id !== item.id);
      const updated = [serializableItem, ...filtered].slice(0, MAX_RECENTS);
      localStorage.setItem(`smart_picker_recents_${recentsKey}`, JSON.stringify(updated));
      setRecents(updated);
    } catch (e) {
      console.warn('Failed to save recent to localStorage', e);
    }
  }, [recentsKey]);

  // Check prefix
  const activePrefix = useMemo(() => {
    if (!prefixes || prefixes.length === 0 || !query) return null;
    return prefixes.find(p => query.startsWith(p.prefix)) || null;
  }, [prefixes, query]);

  // Clean query without prefix
  const cleanQuery = useMemo(() => {
    if (activePrefix) {
      return query.slice(activePrefix.prefix.length).trim();
    }
    return query;
  }, [activePrefix, query]);

  // Handle Async Source with 150ms debounce and AbortController
  useEffect(() => {
    if (!isOpen) return;

    if (typeof source === 'function') {
      // Cancel previous in-flight request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const timer = setTimeout(async () => {
        if (controller.signal.aborted) return;
        setInternalLoading(true);
        try {
          const results = await source(cleanQuery, controller.signal);
          if (!controller.signal.aborted) {
            setAsyncItems(results);
            setInternalLoading(false);
          }
        } catch (err: any) {
          if (err.name !== 'AbortError') {
            console.error('SmartPicker async source fetch error:', err);
            setInternalLoading(false);
          }
        }
      }, 150);

      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    }
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setInternalLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [source, cleanQuery, isOpen, refreshKey]);

  // Base items: either local array or async-fetched items
  const baseItems: SmartPickerItem[] = useMemo(() => {
    if (typeof source !== 'function') {
      return source;
    }
    return asyncItems;
  }, [source, asyncItems]);

  // Reconcile recents strictly against live DB / source items in storage without cascading renders
  useEffect(() => {
    if (!isOpen || !recentsKey || isLoading || recents.length === 0) return;
    const liveIds = new Set(baseItems.map((b) => b.id));
    const pruned = recents.filter((r) => liveIds.has(r.id));
    if (pruned.length !== recents.length) {
      try {
        if (typeof window !== 'undefined') {
          if (pruned.length === 0) {
            localStorage.removeItem(`smart_picker_recents_${recentsKey}`);
          } else {
            localStorage.setItem(`smart_picker_recents_${recentsKey}`, JSON.stringify(pruned));
          }
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [isOpen, recentsKey, isLoading, baseItems, recents]);

  // Combined Items with live-hydrated Recents when cleanQuery is empty
  const prioritizedItems = useMemo(() => {
    if (cleanQuery.trim() === '' && recents.length > 0) {
      const liveMap = new Map(baseItems.map((b) => [b.id, b]));
      const liveRecents = recents
        .map((r) => liveMap.get(r.id))
        .filter((item): item is SmartPickerItem => Boolean(item))
        .map((item) => ({ ...item, category: item.category || 'Recent' }));
      if (liveRecents.length === 0) return baseItems;
      const recentIds = new Set(liveRecents.map((r) => r.id));
      const remaining = baseItems.filter((item) => !recentIds.has(item.id));
      return [...liveRecents, ...remaining];
    }
    return baseItems;
  }, [baseItems, cleanQuery, recents]);

  // Ranked Items using multi-token fuzzy matching
  const filteredItems: ScoredItem[] = useMemo(() => {
    return fuzzyRankItems(prioritizedItems, cleanQuery);
  }, [prioritizedItems, cleanQuery]);

  // Reset active index when query changes asynchronously
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setActiveIndex(0);
    });
    return () => {
      cancelled = true;
    };
  }, [cleanQuery]);

  // Scroll active item into view
  useEffect(() => {
    if (listRef.current) {
      const activeEl = listRef.current.querySelector(`[data-index="${activeIndex}"]`) as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      }
    }
  }, [activeIndex]);

  // Selection Handler
  const handleSelect = useCallback((item: SmartPickerItem) => {
    saveRecent(item);

    if (selection === 'single') {
      onSelect?.(item);
      onClose();
    } else {
      // Multi select toggle
      setSelectedSet(prev => {
        const next = new Set(prev);
        if (next.has(item.id)) {
          next.delete(item.id);
        } else {
          next.add(item.id);
        }
        return next;
      });
    }
  }, [saveRecent, selection, onSelect, onClose]);

  // Multi-select toggle with Shift+Click range selection
  const toggleSelect = useCallback((id: string, shiftKey?: boolean) => {
    const currentIdx = filteredItems.findIndex(i => i.item.id === id);

    if (shiftKey && lastSelectedIdxRef.current !== undefined && currentIdx !== -1) {
      const start = Math.min(lastSelectedIdxRef.current, currentIdx);
      const end = Math.max(lastSelectedIdxRef.current, currentIdx);
      const rangeIds = filteredItems.slice(start, end + 1).map(i => i.item.id);

      setSelectedSet(prev => {
        const next = new Set(prev);
        rangeIds.forEach(rangeId => next.add(rangeId));
        return next;
      });
    } else {
      setSelectedSet(prev => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
      if (currentIdx !== -1) {
        lastSelectedIdxRef.current = currentIdx;
      }
    }
  }, [filteredItems]);

  // Sync multi-select state to onMultiSelect callback
  useEffect(() => {
    if (selection === 'multi' && onMultiSelect) {
      const selectedItems = baseItems.filter(i => selectedSet.has(i.id));
      onMultiSelect(selectedItems);
    }
  }, [selectedSet, selection, onMultiSelect, baseItems]);

  // Keyboard Navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    // IME Composition Guard (don't select on Enter while typing Korean/Japanese/Chinese)
    if (e.nativeEvent.isComposing) return;

    // Direct Create New shortcut: Alt+N or Ctrl+Enter
    if ((e.altKey && (e.key.toLowerCase() === 'n' || e.key.toLowerCase() === 'c')) || (e.ctrlKey && e.key === 'Enter')) {
      e.preventDefault();
      if (createAction) {
        createAction.onClick(cleanQuery);
        return;
      } else if (emptyAction) {
        emptyAction.onClick(cleanQuery);
        return;
      }
    }

    const totalCount = filteredItems.length + (allowCustom && cleanQuery.trim() ? 1 : 0);
    if (totalCount === 0) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (createAction) {
          createAction.onClick(cleanQuery);
        } else if (emptyAction) {
          emptyAction.onClick(cleanQuery);
        }
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => (prev < totalCount - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => (prev > 0 ? prev - 1 : totalCount - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIndex(totalCount - 1);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      setActiveIndex(prev => Math.min(prev + 5, totalCount - 1));
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      setActiveIndex(prev => Math.max(prev - 5, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex < filteredItems.length) {
        handleSelect(filteredItems[activeIndex].item);
      } else if (allowCustom && cleanQuery.trim() && activeIndex === filteredItems.length) {
        onCustomAdd?.(cleanQuery.trim());
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }, [filteredItems, activeIndex, allowCustom, cleanQuery, createAction, emptyAction, handleSelect, onCustomAdd, onClose]);

  return {
    query,
    setQuery,
    filteredItems,
    activeIndex,
    setActiveIndex,
    isLoading,
    selectedSet,
    toggleSelect,
    activePrefix,
    recents,
    handleSelect,
    handleKeyDown,
    listRef,
    inputRef,
    lastSelectedIdxRef,
  };
}
