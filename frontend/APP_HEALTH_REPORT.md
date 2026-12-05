# Vyavastha App Health Report
**Status:** Verified with known ESLint technical debt (`@typescript-eslint/no-explicit-any`)

---

## Summary Dashboard

| Check | Status | Count |
|---|---|---|
| TypeScript (`npx tsc --noEmit`) | PASS | 0 errors |
| ESLint (`npx eslint . --quiet`) | WARN/FAIL | 716 errors (mostly `@typescript-eslint/no-explicit-any`), 0 warnings |
| Backend Gateway Endpoint | `http://127.0.0.1:20203` | Live when started via `start.py` / `start.bat` |

---

## Verified Details

- **TypeScript Errors (0):** `next.config.ts` enforces strict build typechecking (`ignoreBuildErrors` removed).
- **ESLint Errors (716):** Unignored `src/generated/**` excluded in `eslint.config.mjs`; pre-existing `@typescript-eslint/no-explicit-any` annotations remain in legacy pages/client helpers.
- **Backend URL:** Configured via `BACKEND_URL=http://127.0.0.1:20203` with `/api/v1/*` and domain aliases in `frontend/next.config.ts`.
