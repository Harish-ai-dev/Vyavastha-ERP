"use client";

import React, { useEffect, useId, useState } from "react";

export interface DynamicBrandConfig {
  name: string;
  badge: string;
  logoUrl: string | null;
}

const DEFAULT_BRAND: DynamicBrandConfig = {
  name: "Vyavastha",
  badge: "ERP",
  logoUrl: null,
};

let cachedBrand: DynamicBrandConfig | null = null;
let inflightBrandPromise: Promise<DynamicBrandConfig> | null = null;

async function fetchBrandingConfig(force = false): Promise<DynamicBrandConfig> {
  if (!force && cachedBrand) return cachedBrand;
  if (!force && inflightBrandPromise) return inflightBrandPromise;

  inflightBrandPromise = fetch("/api/v1/branding", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) return DEFAULT_BRAND;
      const data = await res.json();
      const next: DynamicBrandConfig = {
        name: typeof data?.brand_name === "string" && data.brand_name.trim() ? data.brand_name.trim() : DEFAULT_BRAND.name,
        badge: typeof data?.brand_badge === "string" ? data.brand_badge : DEFAULT_BRAND.badge,
        logoUrl: typeof data?.company_logo === "string" && data.company_logo ? data.company_logo : null,
      };
      cachedBrand = next;
      return next;
    })
    .catch(() => DEFAULT_BRAND)
    .finally(() => {
      inflightBrandPromise = null;
    });

  return inflightBrandPromise;
}

export function useBrandConfig(): DynamicBrandConfig {
  const [brand, setBrand] = useState<DynamicBrandConfig>(() => cachedBrand || DEFAULT_BRAND);

  useEffect(() => {
    let active = true;
    void fetchBrandingConfig(false).then((next) => {
      if (active) setBrand(next);
    });

    const handleRefresh = () => {
      cachedBrand = null;
      void fetchBrandingConfig(true).then((next) => {
        if (active) setBrand(next);
      });
    };

    window.addEventListener("vyavastha-branding-changed", handleRefresh);
    return () => {
      active = false;
      window.removeEventListener("vyavastha-branding-changed", handleRefresh);
    };
  }, []);

  return brand;
}

export interface BrandMarkProps {
  size?: number;
  className?: string;
  variant?: "mark" | "squircle";
  theme?: "auto" | "light" | "dark";
}

/**
 * BrandMark: Architectural multi-color origami prism logo for Vyavastha ERP.
 * Combines Electric Violet, Sky Cyan, Mint Emerald, and Sunset Coral facets
 * into an interlocking geometric "V" representing order and governance.
 * Conforms to Apple HIG fluid response and continuous curvature aesthetics.
 */
export function BrandMark({
  size = 32,
  className = "",
  variant = "mark",
  theme = "auto",
}: BrandMarkProps) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");
  const brand = useBrandConfig();
  const [imgFailed, setImgFailed] = useState(false);

  if (variant === "squircle") {
    return <AppIcon size={size} theme={theme} className={className} />;
  }

  if (brand.logoUrl && !imgFailed) {
    return (
      <div
        className={`relative inline-flex items-center justify-center shrink-0 rounded-lg overflow-hidden transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.03] active:scale-[0.96] ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={brand.logoUrl}
          alt={`${brand.name} logo`}
          width={size}
          height={size}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.03] active:scale-[0.96] cursor-pointer ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label="Vyavastha ERP Multi-Color BrandMark"
    >
      <svg
        viewBox="0 0 512 512"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-sm select-none"
      >
        <defs>
          {/* Facet 1: Electric Violet / Royal Indigo (Left Wing) */}
          <linearGradient id={`${uid}-indigo`} x1="120" y1="110" x2="256" y2="380" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#818CF8" />
            <stop offset="40%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#4338CA" />
          </linearGradient>

          {/* Facet 2: Sunset Coral / Orange (Right Wing) */}
          <linearGradient id={`${uid}-coral`} x1="392" y1="110" x2="256" y2="380" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="45%" stopColor="#F43F5E" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>

          {/* Facet 3: Sky Cyan / Azure Cobalt (Inner Apex Nexus) */}
          <linearGradient id={`${uid}-cyan`} x1="200" y1="180" x2="312" y2="360" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>

          {/* Facet 4: Mint Emerald / Teal (Harmonic Base Anchor) */}
          <linearGradient id={`${uid}-mint`} x1="170" y1="280" x2="340" y2="440" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="50%" stopColor="#059669" />
            <stop offset="100%" stopColor="#0D9488" />
          </linearGradient>

          {/* Golden Apex Accent */}
          <linearGradient id={`${uid}-amber`} x1="280" y1="120" x2="360" y2="240" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FCD34D" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>

          {/* Radial Ambient Core Glow */}
          <radialGradient id={`${uid}-glow`} cx="256" cy="270" r="220" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.25" />
            <stop offset="50%" stopColor="#06B6D4" stopOpacity="0.1" />
            <stop offset="90%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient Chromatic Core Glow */}
        <circle cx="256" cy="270" r="200" fill={`url(#${uid}-glow)`} />

        {/* Faceted Multi-Color Monogram 'V' */}
        <g className="origin-center">
          {/* Left Primary Wing (Indigo/Violet) */}
          <path d="M128 112 H192 L256 310 L216 348 L128 112 Z" fill={`url(#${uid}-indigo)`} />
          {/* Right Primary Wing (Coral/Orange) */}
          <path d="M384 112 H320 L256 310 L296 348 L384 112 Z" fill={`url(#${uid}-coral)`} />
          {/* Center Apex Prism Nexus (Cyan/Azure) */}
          <path d="M256 168 L308 268 L256 352 L204 268 Z" fill={`url(#${uid}-cyan)`} fillOpacity="0.96" />
          {/* Upper Right Accent Prism (Amber) */}
          <path d="M320 112 L356 112 L288 232 L272 202 Z" fill={`url(#${uid}-amber)`} fillOpacity="0.88" />
          {/* Base Keystone Anchor (Mint/Emerald) */}
          <path d="M216 348 L256 310 L296 348 L256 424 Z" fill={`url(#${uid}-mint)`} />

          {/* Precision Specular Highlights (Apple Glass Sheen) */}
          <path
            d="M128 112 L256 424 L384 112"
            stroke="white"
            strokeWidth="2.5"
            strokeOpacity="0.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M192 112 L256 310 L320 112"
            stroke="white"
            strokeWidth="1.8"
            strokeOpacity="0.4"
            strokeLinecap="round"
          />
          <path
            d="M256 168 L204 268 L256 352 L308 268 Z"
            stroke="white"
            strokeWidth="1.5"
            strokeOpacity="0.5"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}

export interface AppIconProps {
  size?: number;
  className?: string;
  theme?: "auto" | "light" | "dark";
}

/**
 * AppIcon: Full Apple HIG continuous-curvature squircle app icon.
 * Supports Dark (Obsidian Glass) and Light (Porcelain Platinum) themes.
 */
export function AppIcon({ size = 40, className = "", theme = "auto" }: AppIconProps) {
  const darkSrc = "/assets/icon-dark.png";
  const lightSrc = "/assets/icon-light.png";

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 rounded-[22.5%] overflow-hidden shadow-md transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.03] active:scale-[0.96] cursor-pointer ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label="Vyavastha ERP App Icon"
    >
      {theme === "dark" && (
        <img src={darkSrc} alt="Vyavastha Dark Icon" width={size} height={size} className="w-full h-full object-cover" />
      )}
      {theme === "light" && (
        <img src={lightSrc} alt="Vyavastha Light Icon" width={size} height={size} className="w-full h-full object-cover" />
      )}
      {theme === "auto" && (
        <>
          <img src={darkSrc} alt="Vyavastha Dark Icon" width={size} height={size} className="w-full h-full object-cover hidden dark:block" />
          <img src={lightSrc} alt="Vyavastha Light Icon" width={size} height={size} className="w-full h-full object-cover block dark:hidden" />
        </>
      )}
    </div>
  );
}

export interface BrandLogoProps {
  size?: number;
  showSubtitle?: boolean;
  showBadge?: boolean;
  useAppIcon?: boolean;
  theme?: "auto" | "light" | "dark";
  className?: string;
}

/**
 * BrandLogo: Master horizontal lockup pairing the multi-color Mark or App Icon
 * with crisp enterprise typography and chromatic ERP status pill.
 * Automatically adapts to light & dark themes or forces specific theme override.
 */
export function BrandLogo({
  size = 32,
  showSubtitle = false,
  showBadge = true,
  useAppIcon = false,
  theme = "auto",
  className = "",
}: BrandLogoProps) {
  const brand = useBrandConfig();

  const titleClass =
    theme === "light"
      ? "text-foreground"
      : theme === "dark"
      ? "text-foreground"
      : "text-foreground";

  const subtitleClass = "text-muted-foreground";

  return (
    <div className={`inline-flex items-center gap-3 select-none min-w-0 ${className}`}>
      {useAppIcon ? <AppIcon size={size} theme={theme} /> : <BrandMark size={size} theme={theme} />}
      <div className="flex flex-col min-w-0 justify-center">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`font-extrabold tracking-tight text-sm sm:text-base leading-none truncate transition-colors ${titleClass}`}>
            {brand.name}
          </span>
          {showBadge && brand.badge && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold tracking-wide uppercase bg-primary/12 text-primary border border-primary/25 leading-none shrink-0">
              {brand.badge}
            </span>
          )}
        </div>
        {showSubtitle && (
          <span className={`text-[10px] uppercase tracking-widest font-semibold mt-0.5 truncate transition-colors ${subtitleClass}`}>
            Enterprise Platform
          </span>
        )}
      </div>
    </div>
  );
}

export default BrandLogo;
