import React from 'react';

export const SmartPickerSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div className="space-y-1 p-1 animate-pulse border-0">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={`skeleton-${i}`}
          className="flex items-center gap-3.5 px-4 py-3 min-h-[48px] rounded-xl bg-white/[0.02] border-0"
        >
          <div className="w-10 h-10 rounded-xl bg-white/[0.05] shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 bg-white/[0.07] rounded-md w-3/5" />
            <div className="h-2.5 bg-white/[0.04] rounded-md w-4/5" />
          </div>
          <div className="w-16 h-5 rounded-md bg-white/[0.04] shrink-0" />
        </div>
      ))}
    </div>
  );
};
