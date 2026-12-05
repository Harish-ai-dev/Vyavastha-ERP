import React from 'react';

interface SmartPickerHeaderProps {
  title?: string;
  icon?: React.ReactNode;
  countText?: string;
  createAction?: {
    label: string;
    onClick: (query?: string) => void;
  };
  query?: string;
  onClose: () => void;
}

export const SmartPickerHeader: React.FC<SmartPickerHeaderProps> = ({
  title,
  icon,
  countText,
  createAction,
  query,
  onClose,
}) => {
  if (!title) return null;

  return (
    <div className="relative flex items-center justify-between gap-4 px-1 pb-4 shrink-0 border-0 select-none z-10">
      <div className="flex items-center gap-3 min-w-0">
        <h3 className="text-lg sm:text-xl font-bold text-[#EEEEF0] tracking-wide uppercase truncate">
          {title}
        </h3>
        {countText && (
          <span className="text-[11px] font-mono text-[#7B7B8E] bg-[#15151F] px-2.5 py-1 rounded-lg border border-white/[0.08]">
            {countText}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        {createAction && (
          <button
            type="button"
            onClick={() => createAction.onClick(query)}
            className="flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-xl border border-[#34C870]/30 bg-[#34C870]/15 hover:bg-[#34C870]/25 text-[#34C870] text-xs sm:text-sm font-semibold tracking-wide transition-all duration-150 cursor-pointer active:scale-95 shadow-sm"
          >
            <span>{createAction.label}</span>
            <span className="text-[10px] text-[#34C870]/90 font-mono px-1 py-0.5 rounded bg-[#34C870]/20">Alt+N</span>
            <span className="text-xs">↗</span>
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close search (Esc)"
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#F0544F]/30 bg-[#F0544F]/15 hover:bg-[#F0544F]/25 text-[#F0544F] text-xs sm:text-sm font-semibold tracking-wider transition-all duration-150 cursor-pointer active:scale-95 shadow-sm"
        >
          <span className="text-[11px] font-mono text-[#F0544F]/90">ESC</span>
          <span className="text-[#F0544F] font-bold text-xs">✕</span>
        </button>
      </div>
    </div>
  );
};
