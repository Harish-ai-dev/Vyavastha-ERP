# Frontend Directory

This directory contains the Next.js App Router frontend for the ERP application.

## Root Files

- `package.json`: Defines project metadata, scripts, and dependencies.
- `next.config.ts`: Next.js configuration, including API rewrites to the FastAPI backend.
- `tsconfig.json`: TypeScript configuration.
- `capacitor.config.ts`: Capacitor config for mobile compilation.
- `components.json`: shadcn/ui components configuration.
- `eslint.config.mjs`: ESLint configuration.
- `postcss.config.mjs`: PostCSS configuration for Tailwind v4.
- `.gitignore`: Git ignored files list.
- `.env`: Environment variables (e.g., `NEXTAUTH_SECRET`, `BACKEND_URL`, `NEXT_PUBLIC_PAYLOAD_ENCRYPTION_KEY`).
- `AGENTS.md` / `CLAUDE.md`: AI agent notes.
- `APP_HEALTH_REPORT.md` / `audit_*.md`: Health and audit reports from automated scripts.
- `generate_pages.*` / `update_*.py` / `audit-script.js`: Utility scripts for code generation and auditing.

## Scripts

- `dev`: Starts the Next.js development server.
- `build`: Builds the Next.js application for production.
- `start`: Starts the Next.js production server.
- `lint`: Runs ESLint to catch code issues.
- `scan`: Runs `scripts/auto-engine.mjs` for a full health check (TypeScript, ESLint, backend ping, route check).

## Dependencies

- `next`: React framework for the application.
- `react`, `react-dom`: UI rendering library.
- `tailwindcss`: Utility-first CSS framework for styling.
- `lucide-react`: Icon library.
- `framer-motion`: Animation library.
- `axios`: HTTP client for API requests.
- `crypto-js`: AES encryption for API payloads.
- `@capacitor/core`: For cross-platform mobile compilation.
- `shadcn/ui` components: Radix-UI based accessible component primitives.

## Next.js App Router & The `(admin)` Route Group

This project uses the Next.js App Router (`src/app`). 
The `(admin)` route group provides a shared layout for all authenticated pages without affecting the URL path. It includes the `Sidebar`, `Topbar`, `GlobalCommandPalette`, `UniversalSearchModal`, and `SetupCheck` components. 

## AES Encryption on API Calls

The frontend communicates with the backend using custom AES-CBC encryption. Payloads are encrypted using a key from `process.env.NEXT_PUBLIC_PAYLOAD_ENCRYPTION_KEY` via `crypto-js` before being sent. Responses are decrypted similarly. This is handled centrally in `src/api/client.ts`.

## Theme System

The application uses CSS variables and a dark/light mode toggle implemented in the `Topbar` component, with styles configured in `globals.css` and Tailwind.
