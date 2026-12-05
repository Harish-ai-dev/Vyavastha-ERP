"use client";
/**
 * StarRating — universal 1-5 star rating component for every ERP form.
 * Displays read-only score OR interactive (onClick) mode.
 * Supports half-stars, custom sizes, and animated fill.
 */
import { useId, useState } from "react";
import { Star } from "lucide-react";

interface StarRatingProps {
  /** Current value 0–5 (supports decimals for display) */
  value: number;
  /** Max stars (default 5) */
  max?: number;
  /** If provided, becomes interactive */
  onChange?: (v: number) => void;
  /** px size of each star (default 18) */
  size?: number;
  /** Show numeric label */
  showLabel?: boolean;
  /** Label suffix e.g. "/ 5.0" */
  labelSuffix?: string;
  className?: string;
}

export function StarRating({
  value,
  max = 5,
  onChange,
  size = 18,
  showLabel = true,
  labelSuffix,
  className = "",
}: StarRatingProps) {
  const [hover, setHover] = useState<number | null>(null);
  const gradId = useId();
  const display = hover ?? value;

  const colorClass = (star: number) => {
    const filled = display >= star;
    const half = !filled && display >= star - 0.5;
    if (filled) return "text-amber-500 dark:text-amber-400";
    if (half) return "text-amber-500/60 dark:text-amber-400/60";
    return "text-muted-foreground/30";
  };

  const fill = (star: number) => {
    if (display >= star) return "currentColor";
    if (display >= star - 0.5) return `url(#${gradId})`;
    return "none";
  };

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <linearGradient id={gradId}>
            <stop offset="50%" stopColor="rgb(251,191,36)" />
            <stop offset="50%" stopColor="transparent" />
          </linearGradient>
        </defs>
      </svg>
      {Array.from({ length: max }, (_, i) => i + 1).map((star) => (
        <button
          key={star}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(star)}
          onMouseEnter={() => onChange && setHover(star)}
          onMouseLeave={() => onChange && setHover(null)}
          className={`leading-none bg-transparent border-none outline-none transition-transform flex items-center justify-center ${
            onChange ? "min-h-[44px] min-w-[28px] px-0.5 cursor-pointer hover:scale-110" : "p-0 cursor-default"
          }`}
          aria-label={`${star} stars`}
        >
          <Star
            size={size}
            fill={fill(star)}
            className={`transition-colors duration-150 ${colorClass(star)}`}
          />
        </button>
      ))}
      {showLabel && (
        <span className="text-xs font-mono text-muted-foreground ml-0.5 tabular-nums">
          {value.toFixed(1)}{labelSuffix ?? " / 5.0"}
        </span>
      )}
    </span>
  );
}
