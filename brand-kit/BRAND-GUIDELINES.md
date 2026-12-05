# Vyavastha ERP — Official Brand Kit & Identity Guidelines

> **System of Record • Local Enterprise Architecture • Indian GST Engine**

---

## 1. Brand Philosophy & Symbolism

**Vyavastha** (व्यवस्था) represents order, systematic coordination, and institutional governance. The brand monogram is an interlocking 3D origami prism that unites four distinct enterprise pillars into a unified, monolithic **'V'**:

| Color & Facet | Hex Code | Symbolic Domain |
| :--- | :--- | :--- |
| **Royal Indigo & Electric Violet** | `#6366F1` &bull; `#4338CA` | Core Platform, Security & Identity |
| **Sky Cyan & Azure Cobalt** | `#38BDF8` &bull; `#1D4ED8` | Financial Accounting, Ledger & Bank Reconciliation |
| **Mint Emerald & Teal** | `#34D399` &bull; `#059669` | Inventory Control, Warehousing & Goods Receipts |
| **Sunset Coral & Hot Orange** | `#F43F5E` &bull; `#EA580C` | Quotations, Sales Orders & Customer Pipeline |
| **Amber Spark** | `#FBBF24` | Apex Performance & Multi-Tier Approvals |

---

## 2. The 60-30-10 Color Architecture

To maintain B2B enterprise sobriety and credibility with corporate auditors and CFOs, all brand surfaces strictly obey the **60-30-10** balance:

- **60% Structural Foundation**: Deep Obsidian Glass (`#0B0E17`) on dark mode; Porcelain Frosted Slate (`#F8FAFC` to `#FFFFFF`) on light mode.
- **30% Enterprise Stability**: Royal Indigo and Azure Cobalt forming the structural backbone of the mark and typography.
- **10% Chromatic Refraction**: Accent highlights on the secondary wings and keystones to communicate modern intelligence without looking juvenile.

---

## 3. Light vs. Dark Theme Usage Matrix

| Surface / Use Case | Recommended Asset | Format |
| :--- | :--- | :--- |
| **Dark Theme Web Application** | `brand-kit/dark/logo-dark.svg` | Scalable Vector SVG |
| **Light Theme Web Application** | `brand-kit/light/logo-light.svg` | Scalable Vector SVG |
| **macOS / iOS Dark Dock Icon** | `brand-kit/dark/icon-dark-1024.png` | 1024x1024 RGBA PNG |
| **macOS / iOS Light Dock Icon** | `brand-kit/light/icon-light-1024.png` | 1024x1024 RGBA PNG |
| **PWA Mobile Homescreen** | `brand-kit/dark/icon-dark-192.png` | 192x192 RGBA PNG |
| **GST Invoices & Physical Printing** | `brand-kit/monochrome/logo-mono-black.svg` | 1-bit High-Contrast Vector |
| **Social / GitHub / OpenGraph** | `brand-kit/dark/banner-dark.png` | 1200x630 Banner Card |

---

## 4. Minimum Clear Space & Sizing Rules

- **Clear Space Rule**: Maintain an exclusion zone around all logos equal to at least half the width of the monogram ($X/2$). No text, buttons, or visual artifacts may enter this perimeter.
- **Minimum Digital Sizes**:
  - Horizontal Lockup: Minimum 160px width.
  - App Icon Squircle: Minimum 32px &times; 32px (Browser Favicon: 16px &times; 16px).
- **Minimum Print Sizes**:
  - Horizontal Lockup on Invoices: Minimum 35mm (1.4 inches).
  - Standalone Monogram: Minimum 10mm (0.4 inches).

---

## 5. Complete Brand Kit Directory Map

```
brand-kit/
├── BRAND-GUIDELINES.md                  # This document
├── dark/
│   ├── icon-dark-1024.png               # Master 3D Squircle (1024x1024)
│   ├── icon-dark-512.png                # PWA Store Resolution
│   ├── icon-dark-192.png                # Android Mobile Homescreen
│   ├── icon-dark-64.png                 # Taskbar / Shortcut Icon
│   ├── icon-dark-32.png                 # Browser Bookmark Icon
│   ├── icon-dark-16.png                 # Micro Favicon
│   ├── logo-dark.svg                    # Scalable Vector Horizontal Logo
│   ├── logo-dark.png                    # High-Res 2400x560 Horizontal Logo
│   └── banner-dark.png                  # 1200x630 Social / OG Card
├── light/
│   ├── icon-light-1024.png              # Master Porcelain 3D Squircle (1024x1024)
│   ├── icon-light-512.png               # PWA Light Resolution
│   ├── icon-light-192.png               # Mobile Light Homescreen
│   ├── icon-light-64.png                # Light Desktop Icon
│   ├── icon-light-32.png                # Light Bookmark Icon
│   ├── icon-light-16.png                # Light Micro Favicon
│   ├── logo-light.svg                   # Scalable Vector Light Horizontal Logo
│   ├── logo-light.png                   # High-Res 2400x560 Light Horizontal Logo
│   └── banner-light.png                 # 1200x630 Light Social Banner Card
├── monochrome/
│   ├── logo-mono-black.svg              # 1-bit High-Contrast Vector (GST Print)
│   ├── logo-mono-black.png              # High-Res 2400x560 Black on Transparent
│   ├── logo-mono-white.svg              # Inverted White Vector Silhouette
│   └── logo-mono-white.png              # High-Res 2400x560 White on Transparent
└── vectors/
    ├── logo-dark.svg                    # Master Dark Vector
    ├── logo-light.svg                   # Master Light Vector
    ├── icon-dark.svg                    # Scalable Dark Squircle
    ├── icon-light.svg                   # Scalable Light Squircle
    ├── logo-mark.svg                    # Standalone Transparent V Monogram
    ├── logo-mono-black.svg              # B&W Print Vector
    ├── logo-mono-white.svg              # Inverted Print Vector
    └── favicon.svg                      # Scalable Browser Favicon
```
