"use client";

import React, { useEffect, useRef, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { SmartPickerProps, SmartPickerItem } from './types';
import { useSmartPicker } from './useSmartPicker';
import { SmartPickerRow } from './SmartPickerRow';
import { SmartPickerSkeleton } from './SmartPickerSkeleton';
import { SmartPickerHeader } from './SmartPickerHeader';
import { SmartPickerFooter } from './SmartPickerFooter';
import { SmartPickerPreview } from './SmartPickerPreview';

export const SmartPicker: React.FC<SmartPickerProps> = (props) => {
  const {
    isOpen,
    onClose,
    mode = 'modal',
    selection = 'single',
    title,
    icon,
    placeholder = 'Type to search...',
    groups = false,
    emptyAction,
    allowCustom = false,
    onCustomAdd,
    anchorEl,
    className = '',
  } = props;

  const [mounted, setMounted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const {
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
  } = useSmartPicker(props);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Save previous focus on open and restore on close
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement;
      // Focus search input after modal opens, unless coarse pointer (mobile touch) in popover
      const isCoarse = window.matchMedia('(pointer: coarse)').matches;
      if (!(mode === 'popover' && isCoarse)) {
        setTimeout(() => {
          inputRef.current?.focus();
        }, 50);
      }
    } else {
      previousFocusRef.current?.focus();
    }
  }, [isOpen, mode, inputRef]);

  // Focus trap for modal mode
  useEffect(() => {
    if (!isOpen || mode !== 'modal') return;

    const handleTabKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !containerRef.current) return;
      const focusableEls = containerRef.current.querySelectorAll<HTMLElement>(
        'input, button, [tabindex]:not([tabindex="-1"])'
      );
      if (focusableEls.length === 0) return;

      const firstEl = focusableEls[0];
      const lastEl = focusableEls[focusableEls.length - 1];

      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };

    document.addEventListener('keydown', handleTabKey);
    return () => document.removeEventListener('keydown', handleTabKey);
  }, [isOpen, mode]);

  // Global window keyboard handler to ensure Arrow keys, Enter, and Esc ALWAYS work anywhere in modal
  useEffect(() => {
    if (!isOpen || mode !== 'modal') return;

    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      // Alt+N / Ctrl+Enter shortcut
      if ((e.altKey && (e.key.toLowerCase() === 'n' || e.key.toLowerCase() === 'c')) || (e.ctrlKey && e.key === 'Enter')) {
        e.preventDefault();
        const create = props.createAction || (props.emptyAction ? { label: props.emptyAction.label, onClick: (q?: string) => props.emptyAction?.onClick?.(q || query) } : undefined);
        create?.onClick(query);
        return;
      }

      // If ArrowDown / ArrowUp / Enter / Home / End / PageDown / PageUp
      if (['ArrowDown', 'ArrowUp', 'Enter', 'Home', 'End', 'PageDown', 'PageUp'].includes(e.key)) {
        if (document.activeElement === inputRef.current) {
          return; // Let input's onKeyDown handle it when directly focused
        }

        if (e.key === 'Enter' && (document.activeElement as HTMLElement)?.tagName === 'BUTTON') {
          return;
        }

        e.preventDefault();
        const total = filteredItems.length;
        if (total === 0) return;

        if (e.key === 'ArrowDown') {
          setActiveIndex(prev => (prev < total - 1 ? prev + 1 : 0));
        } else if (e.key === 'ArrowUp') {
          setActiveIndex(prev => (prev > 0 ? prev - 1 : total - 1));
        } else if (e.key === 'Home') {
          setActiveIndex(0);
        } else if (e.key === 'End') {
          setActiveIndex(total - 1);
        } else if (e.key === 'Enter') {
          if (filteredItems[activeIndex]) {
            handleSelect(filteredItems[activeIndex].item);
          }
        }
        inputRef.current?.focus({ preventScroll: true });
      }
    };

    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [isOpen, mode, filteredItems, activeIndex, handleSelect, onClose, props.createAction, props.emptyAction, query, setActiveIndex, inputRef]);

  // Touch Drag-to-Dismiss on mobile bottom sheet
  const touchStartY = useRef<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;
    if (deltaY > 80) {
      onClose();
    }
    touchStartY.current = null;
  };

  // Group items by category if groups enabled
  const groupedItems = useMemo(() => {
    if (!groups) return null;
    const map = new Map<string, typeof filteredItems>();
    for (const scored of filteredItems) {
      const cat = scored.item.category || 'General';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(scored);
    }
    return Array.from(map.entries());
  }, [groups, filteredItems]);

  if (!isOpen && mode !== 'inline') return null;
  if (!mounted && mode !== 'inline') return null;

  const contentCount = filteredItems.length;

  // Render Full Screen Command Surface when mode === 'modal'
  if (mode === 'modal') {
    return createPortal(
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Smart Search'}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`fixed inset-0 w-screen h-screen z-[99999] bg-[#0B0B12] text-[#EEEEF0] flex flex-col p-5 sm:p-8 lg:p-10 select-none overflow-hidden animate-in fade-in duration-200 ${className}`}
        style={{
          paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 24px)',
        }}
        onClick={(e) => {
          // If clicked backdrop/empty area, refocus input
          inputRef.current?.focus({ preventScroll: true });
        }}
      >
        {/* Subtle elevated ambient glow matching app accent */}
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-full max-w-5xl h-80 bg-[radial-gradient(ellipse_80%_50%_at_50%_0%,rgba(79,142,247,0.12),transparent_70%)] pointer-events-none blur-3xl" />

        {/* Mobile Touch Drag Handle */}
        <div className="sm:hidden flex items-center justify-center pt-0 pb-2">
          <div className="w-12 h-1 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <SmartPickerHeader
          title={title}
          icon={icon}
          countText={undefined}
          createAction={props.createAction || (props.emptyAction ? { label: props.emptyAction.label, onClick: (q) => props.emptyAction?.onClick?.(q || query) } : undefined)}
          query={query}
          onClose={onClose}
        />

        {/* Seamless Search Bar (No outline lines, exact app #15151F card color) */}
        <div className="relative shrink-0 pb-4 pt-1 z-10">
          <div className="relative flex items-center bg-[#15151F] rounded-xl border border-white/[0.08] focus-within:border-[#4F8EF7]/50 focus-within:ring-2 focus-within:ring-[#4F8EF7]/20 transition-all duration-150 px-4 h-13 sm:h-14">
            <Search size={18} className="text-[#7B7B8E] mr-3 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={isOpen}
              aria-controls="smart-picker-listbox"
              aria-activedescendant={
                filteredItems[activeIndex]
                  ? `smart-picker-option-${activeIndex}`
                  : undefined
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder || 'Type to search...'}
              className="flex-1 bg-transparent text-[#EEEEF0] placeholder:text-[#7B7B8E] font-medium text-base outline-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 border-0 shadow-none focus:shadow-none pr-20"
              style={{ outline: 'none', boxShadow: 'none' }}
            />

            <div className="absolute right-3.5 flex items-center gap-1.5 select-none">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="w-5 h-5 rounded-lg text-[#7B7B8E] hover:text-[#EEEEF0] hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors mr-1"
                >
                  <X size={13} />
                </button>
              )}

              <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[#7B7B8E] text-[10px] font-mono font-medium flex items-center gap-0.5 border border-white/[0.08]">
                ↵
              </span>
              <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[#7B7B8E] text-[10px] font-mono font-medium flex items-center gap-0.5 border border-white/[0.08]">
                ↑ ↓
              </span>
            </div>
          </div>

          {/* Global Search Prefix One-line Hint */}
          {activePrefix && (
            <div className="mt-2.5 px-3 flex items-center gap-2 text-xs text-[#4F8EF7] font-semibold animate-in fade-in duration-100">
              <span className="font-bold font-mono px-2 py-0.5 rounded-lg bg-[#4F8EF7]/15 border border-[#4F8EF7]/25">
                {activePrefix.prefix}
              </span>
              <span>{activePrefix.hint}</span>
            </div>
          )}
        </div>

        {/* Screen-reader live announcement */}
        <div className="sr-only" aria-live="polite">
          {isLoading
            ? 'Searching...'
            : `${filteredItems.length} results available`}
        </div>

        {/* Full-width Results Listbox */}
        <div
          id="smart-picker-listbox"
          role="listbox"
          ref={listRef}
          className="relative flex-1 min-h-0 overflow-y-auto px-1 py-1 space-y-1.5 scrollbar-none [&::-webkit-scrollbar]:hidden border-0 z-10"
          style={{ scrollBehavior: 'smooth' }}
        >
          {/* Loading Skeleton */}
          {isLoading && filteredItems.length === 0 ? (
            <SmartPickerSkeleton count={6} />
          ) : filteredItems.length > 0 ? (
            groups && groupedItems ? (
              groupedItems.map(([category, items]) => (
                <div key={category} className="space-y-1.5 mb-4">
                  <div className="sticky top-0 z-10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4F8EF7] bg-[#0B0B12]/95 backdrop-blur-md rounded-xl mb-1 border-b border-white/[0.05]">
                    {category}
                  </div>
                  {items.map((scored) => {
                    const globalIdx = filteredItems.findIndex(
                      (f) => f.item.id === scored.item.id
                    );
                    return (
                      <SmartPickerRow
                        key={scored.item.id}
                        index={globalIdx}
                        item={scored.item}
                        isActive={globalIdx === activeIndex}
                        isSelected={selectedSet.has(scored.item.id)}
                        isMultiSelect={selection === 'multi'}
                        titleMatches={scored.titleMatches}
                        descMatches={scored.descMatches}
                        onSelect={handleSelect}
                        onToggleSelect={toggleSelect}
                        onMouseEnter={() => setActiveIndex(globalIdx)}
                        renderRow={props.renderRow}
                      />
                    );
                  })}
                </div>
              ))
            ) : (
              filteredItems.slice(0, 100).map((scored, idx) => (
                <SmartPickerRow
                  key={scored.item.id}
                  item={scored.item}
                  index={idx}
                  isActive={idx === activeIndex}
                  isSelected={selectedSet.has(scored.item.id)}
                  isMultiSelect={selection === 'multi'}
                  titleMatches={scored.titleMatches}
                  descMatches={scored.descMatches}
                  onSelect={handleSelect}
                  onToggleSelect={toggleSelect}
                  onMouseEnter={() => setActiveIndex(idx)}
                  renderRow={props.renderRow}
                />
              ))
            )
          ) : (
            /* Empty State */
            <div className="py-20 px-4 text-center space-y-4 border-0">
              <div className="w-12 h-12 rounded-2xl bg-[#15151F] flex items-center justify-center text-[#7B7B8E] mx-auto border border-white/[0.08]">
                <AlertCircle size={22} className="text-[#7B7B8E]" />
              </div>
              <div>
                <p className="text-base font-semibold text-[#EEEEF0]">
                  No results for &quot;{query}&quot;
                </p>
                <p className="text-xs text-[#7B7B8E] mt-1">
                  Check your spelling or try different keywords
                </p>
              </div>

              {emptyAction && (
                <button
                  type="button"
                  onClick={() => {
                    emptyAction.onClick(query);
                    onClose();
                  }}
                  className="h-10 px-5 rounded-xl bg-[#34C870]/15 hover:bg-[#34C870]/25 text-[#34C870] font-semibold text-xs sm:text-sm transition-all duration-150 inline-flex items-center gap-2 cursor-pointer border border-[#34C870]/30 active:scale-95"
                >
                  <span>{emptyAction.label}</span>
                  <span className="text-xs">↗</span>
                </button>
              )}
            </div>
          )}

          {/* Custom Direct Entry Item */}
          {allowCustom &&
            query.trim().length > 0 &&
            !filteredItems.some(
              (f) => f.item.title.toLowerCase() === query.trim().toLowerCase()
            ) && (
              <div
                id={`smart-picker-option-${filteredItems.length}`}
                role="option"
                aria-selected={activeIndex === filteredItems.length}
                data-index={filteredItems.length}
                onClick={() => {
                  onCustomAdd?.(query.trim());
                  onClose();
                }}
                onMouseEnter={() => setActiveIndex(filteredItems.length)}
                className={`group flex items-center justify-between gap-4 px-5 py-3.5 min-h-[58px] rounded-xl transition-all duration-150 cursor-pointer border-0 ${
                  activeIndex === filteredItems.length
                    ? 'bg-[#4F8EF7]/15 text-[#EEEEF0]'
                    : 'bg-[#15151F] text-[#EEEEF0]/80 hover:bg-[#1E1E2A]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-lg bg-[#4F8EF7]/20 text-[#4F8EF7] flex items-center justify-center shrink-0">
                    <Sparkles size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm sm:text-base font-semibold text-[#EEEEF0] truncate">
                      Use Custom: &quot;{query.trim()}&quot;
                    </div>
                    <div className="text-xs text-[#7B7B8E] truncate font-mono">
                      Press Enter to add custom entry
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-lg bg-[#4F8EF7]/20 text-[#4F8EF7]">
                  Custom Entry
                </span>
              </div>
            )}
        </div>

        {/* Desktop Footer (only on multi-select) */}
        {selection === 'multi' && (
          <SmartPickerFooter
            totalCount={filteredItems.length}
            selectedCount={selectedSet.size}
            isMultiSelect={true}
            hasCreateAction={!!(props.createAction || props.emptyAction)}
            onDone={() => {
              const selectedItems = (
                typeof props.source === 'function' ? [] : props.source
              ).filter((i) => selectedSet.has(i.id));
              props.onMultiSelect?.(selectedItems);
              onClose();
            }}
          />
        )}
      </div>,
      document.body
    );
  }

  // Popover or Inline Card Rendering
  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={title || 'Smart Picker'}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative flex flex-col overflow-hidden text-white border-0 transition-all ${
        mode === 'popover'
          ? 'w-full max-w-[720px] bg-[#090d16]/98 backdrop-blur-2xl rounded-2xl max-h-[80dvh] shadow-2xl animate-in fade-in duration-100 p-4 border border-white/[0.08]'
          : 'w-full bg-[#090d16]/98 backdrop-blur-2xl rounded-2xl max-h-none h-auto p-4 border border-white/[0.08]'
      } ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      {mode !== 'popover' && (
        <SmartPickerHeader
          title={title}
          icon={icon}
          countText={undefined}
          createAction={props.createAction || (props.emptyAction ? { label: props.emptyAction.label, onClick: (q) => props.emptyAction?.onClick?.(q || query) } : undefined)}
          query={query}
          onClose={onClose}
        />
      )}

      {/* Unified Search Field */}
      <div className="shrink-0 border-0 pb-3">
        <div className="relative flex items-center bg-[#0d121f] rounded-xl border border-white/[0.12] focus-within:border-[#38bdf8] focus-within:ring-2 focus-within:ring-[#38bdf8]/20 transition-all px-3.5 h-12">
          <Search size={16} className="text-slate-400 mr-2.5 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls="smart-picker-listbox"
            aria-activedescendant={
              filteredItems[activeIndex]
                ? `smart-picker-option-${activeIndex}`
                : undefined
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder || 'Search commands, people, entities...'}
            className="flex-1 bg-transparent text-slate-100 placeholder:text-slate-500 font-medium text-sm outline-none border-0 pr-20"
          />

          <div className="absolute right-3 flex items-center gap-1.5 select-none">
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="w-5 h-5 rounded text-slate-400 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors mr-1"
              >
                <X size={13} />
              </button>
            )}

            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-400 text-[10px] font-mono font-medium flex items-center gap-0.5 border border-white/[0.08]">
              ↵
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-400 text-[10px] font-mono font-medium flex items-center gap-0.5 border border-white/[0.08]">
              ↑ ↓
            </span>
          </div>
        </div>
      </div>

      {/* Results Listbox */}
      <div
        id="smart-picker-listbox"
        role="listbox"
        ref={listRef}
        className="flex-1 overflow-y-auto px-0.5 py-1 space-y-1 scrollbar-none [&::-webkit-scrollbar]:hidden border-0 min-h-[220px] max-h-[56vh]"
        style={{ scrollBehavior: 'smooth' }}
      >
        {isLoading && filteredItems.length === 0 ? (
          <SmartPickerSkeleton count={4} />
        ) : filteredItems.length > 0 ? (
          filteredItems.slice(0, 100).map((scored, idx) => (
            <SmartPickerRow
              key={scored.item.id}
              item={scored.item}
              index={idx}
              isActive={idx === activeIndex}
              isSelected={selectedSet.has(scored.item.id)}
              isMultiSelect={selection === 'multi'}
              titleMatches={scored.titleMatches}
              descMatches={scored.descMatches}
              onSelect={handleSelect}
              onToggleSelect={toggleSelect}
              onMouseEnter={() => setActiveIndex(idx)}
              renderRow={props.renderRow}
            />
          ))
        ) : (
          <div className="py-12 px-4 text-center space-y-3 border-0">
            <p className="text-sm font-semibold text-slate-200">
              No results for &quot;{query}&quot;
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
