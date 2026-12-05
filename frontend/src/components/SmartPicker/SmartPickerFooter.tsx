import React from 'react';
import { Check } from 'lucide-react';

interface SmartPickerFooterProps {
  totalCount: number;
  selectedCount?: number;
  isMultiSelect?: boolean;
  hasCreateAction?: boolean;
  onDone?: () => void;
}

export const SmartPickerFooter: React.FC<SmartPickerFooterProps> = ({
  totalCount,
  selectedCount = 0,
  isMultiSelect = false,
  hasCreateAction = false,
  onDone,
}) => {
  return (
    <div className="hidden sm:flex h-9 px-2 pt-2 mt-1 items-center justify-between text-[11px] text-white/40 border-t border-white/[0.06] shrink-0 select-none">
      {/* Left-aligned keyboard navigation hints with 16px gaps */}
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5">
          <kbd className="px-1.5 py-0.5 rounded bg-white/[0.08] text-white/70 font-mono text-[9px] border-0">
            ↑↓
          </kbd>
          <span>Move</span>
        </span>
        <span className="flex items-center gap-1.5">
          <kbd className="px-1.5 py-0.5 rounded bg-white/[0.08] text-white/70 font-mono text-[9px] border-0">
            ↵
          </kbd>
          <span>{isMultiSelect ? 'Toggle' : 'Select'}</span>
        </span>
        {hasCreateAction && (
          <span className="flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.08] text-white/70 font-mono text-[9px] border-0">
              Alt+N
            </kbd>
            <span>New</span>
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <kbd className="px-1.5 py-0.5 rounded bg-white/[0.08] text-white/70 font-mono text-[9px] border-0">
            Esc
          </kbd>
          <span>Close</span>
        </span>
      </div>

      {/* Right side: Result Count or Multi-select Done Action */}
      <div className="flex items-center gap-3">
        {isMultiSelect ? (
          <div className="flex items-center gap-2.5">
            <span className="font-semibold text-white/70 font-mono">
              {selectedCount} selected
            </span>
            {onDone && (
              <button
                type="button"
                onClick={onDone}
                className="h-6 px-3 rounded-md bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer border-0 shadow-sm"
              >
                <Check size={12} strokeWidth={2.5} />
                <span>Done</span>
              </button>
            )}
          </div>
        ) : (
          <span className="font-mono text-white/40">
            {totalCount} {totalCount === 1 ? 'result' : 'results'}
          </span>
        )}
      </div>
    </div>
  );
};
