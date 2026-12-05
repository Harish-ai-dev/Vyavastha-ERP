# Centralized Brand Assets (`backend/assets/`)

This directory is the **single source of truth** for all branding across Vyavastha ERP.

## How to Change the Logo or Brand Assets
To rebrand the platform or update logos:
1. Simply replace the image files in this folder (`backend/assets/`):
   - `logo.png`: Primary master horizontal logo (used in invoices, quotes, receipts)
   - `logo-dark.png`: Logo displayed on dark background / dark mode
   - `logo-light.png`: Logo displayed on light background / light mode
   - `icon.png`: Square app mark / favicon icon (512×512)
   - `icon-dark.png`: Square app mark for dark themes
   - `icon-light.png`: Square app mark for light themes
   - `favicon.ico`: Browser tab icon
2. **Zero code changes required!**
   - The backend mounts this directory at `/assets/` and `/api/v1/assets/`.
   - The PDF generation engine reads directly from `backend/assets/logo.png`.
   - The frontend automatically fetches the assets from `/assets/` with instant cache-busting.

## Standard Recommended Dimensions
- `logo-dark.png` / `logo-light.png`: 1024×280 or proportional PNG with transparent background.
- `icon.png` / `icon-dark.png` / `icon-light.png`: 512×512 square PNG with transparent background.
- `favicon.ico`: 32×32 or 48×48 standard multi-resolution ICO file.
