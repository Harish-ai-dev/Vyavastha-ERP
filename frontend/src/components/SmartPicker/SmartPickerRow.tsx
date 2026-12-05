import React from 'react';
import { SmartPickerItem } from './types';
import { MatchRange, renderHighlightedText } from './fuzzy';
import { CornerDownLeft, Check, ChevronRight } from 'lucide-react';

interface SmartPickerRowProps {
  item: SmartPickerItem;
  index: number;
  isActive: boolean;
  isSelected: boolean;
  isMultiSelect: boolean;
  titleMatches?: MatchRange[];
  descMatches?: MatchRange[];
  onSelect: (item: SmartPickerItem) => void;
  onToggleSelect: (id: string, shiftKey?: boolean) => void;
  onMouseEnter: () => void;
  renderRow?: (item: SmartPickerItem, active: boolean, selected: boolean) => React.ReactNode;
}

export const SmartPickerRow: React.FC<SmartPickerRowProps> = ({
  item,
  index,
  isActive,
  isSelected,
  isMultiSelect,
  titleMatches = [],
  descMatches = [],
  onSelect,
  onToggleSelect,
  onMouseEnter,
  renderRow,
}) => {
  const handleClick = (e: React.MouseEvent) => {
    if (item.disabled) return;
    if (isMultiSelect) {
      onToggleSelect(item.id, e.shiftKey);
    } else {
      onSelect(item);
    }
  };

  if (renderRow) {
    return (
      <div
        id={`smart-picker-option-${index}`}
        role="option"
        aria-selected={isSelected || isActive}
        data-index={index}
        onClick={handleClick}
        onMouseEnter={onMouseEnter}
        className={`px-4 py-3 rounded-xl transition-all cursor-pointer border-0 select-none ${
          item.disabled ? 'opacity-40 cursor-not-allowed' : ''
        } ${isActive ? 'bg-[#4F8EF7]/20 text-white' : 'bg-transparent text-white/80 hover:bg-white/[0.04]'}`}
      >
        {renderRow(item, isActive, isSelected)}
      </div>
    );
  }

  const hasPrice = item.raw?.sales_price !== undefined || item.raw?.unit_price !== undefined || item.raw?._display_price !== undefined;
  const priceValue = item.raw?.sales_price ?? item.raw?.unit_price ?? item.raw?._display_price;
  const formattedPrice = hasPrice ? `₹${Number(priceValue).toLocaleString('en-IN')}` : null;

  return (
    <div
      id={`smart-picker-option-${index}`}
      role="option"
      aria-selected={isSelected || isActive}
      data-index={index}
      onClick={handleClick}
      onMouseEnter={onMouseEnter}
      className={`group relative flex items-center justify-between gap-4 px-5 py-3.5 min-h-[58px] rounded-xl transition-all duration-150 select-none cursor-pointer border-0 ${
        item.disabled ? 'opacity-40 cursor-not-allowed' : 'active:scale-[0.995]'
      } ${
        isActive
          ? 'bg-[#4F8EF7]/15 text-[#EEEEF0]'
          : isSelected
          ? 'bg-[#1E1E2A] text-[#EEEEF0]'
          : 'bg-transparent text-[#EEEEF0]/80 hover:bg-white/[0.04]'
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        {/* Left Slot: Icon or Checkbox */}
        {(isMultiSelect || item.icon) && (
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all duration-150 ${
              isMultiSelect && isSelected
                ? 'bg-[#4F8EF7] text-white shadow-sm'
                : isActive
                ? 'bg-[#4F8EF7] text-white shadow-sm'
                : isSelected
                ? 'bg-[#4F8EF7]/25 text-[#4F8EF7]'
                : 'bg-white/[0.06] text-[#7B7B8E]'
            }`}
          >
            {isMultiSelect ? (
              <div
                className={`w-4 h-4 rounded flex items-center justify-center transition-colors border ${
                  isSelected ? 'bg-white text-[#4F8EF7] border-white' : 'border-white/30 bg-transparent'
                }`}
              >
                {isSelected && <Check size={12} strokeWidth={3} />}
              </div>
            ) : (
              item.icon
            )}
          </div>
        )}

        {/* Center: Title + Subtitle */}
        <div className="min-w-0 flex-1">
          <div
            className={`text-[15px] font-semibold truncate leading-tight tracking-tight transition-colors duration-150 ${
              isActive ? 'text-[#4F8EF7]' : 'text-[#EEEEF0]'
            }`}
          >
            {renderHighlightedText(item.title, titleMatches)}
          </div>
          <div
            className={`text-[12px] sm:text-[13px] font-normal truncate leading-normal mt-0.5 transition-colors duration-150 ${
              isActive ? 'text-[#EEEEF0]/70' : 'text-[#7B7B8E]'
            }`}
          >
            {item.description
              ? renderHighlightedText(item.description, descMatches)
              : typeof item.meta === 'string'
              ? item.meta
              : 'No GSTIN'}
          </div>
        </div>
      </div>

      {/* Right Slot: State Code, Price, Meta, and Enter Key Indicator */}
      <div className="shrink-0 flex items-center gap-2.5">
        {formattedPrice && (
          <span
            className="px-2.5 py-0.5 rounded-lg font-mono text-xs font-semibold bg-[#34C870]/15 text-[#34C870] border border-[#34C870]/30"
          >
            {formattedPrice}
          </span>
        )}

        {item.raw?.state_code && (
          <span
            className="px-2.5 py-0.5 rounded-lg font-mono text-xs font-medium bg-[#15151F] text-[#EEEEF0] border border-white/[0.08]"
          >
            {item.raw.state_code}
          </span>
        )}

        <kbd
          className={`font-mono text-xs px-2 py-0.5 rounded-lg transition-all duration-150 flex items-center gap-1 ${
            isActive
              ? 'opacity-100 text-[#4F8EF7] bg-[#4F8EF7]/20 border border-[#4F8EF7]/30'
              : 'opacity-0 text-[#7B7B8E] pointer-events-none'
          }`}
        >
          <span>enter</span>
          <span className="text-[#4F8EF7] font-bold">✔</span>
        </kbd>
      </div>
    </div>
  );
};
