# Directory Scope & Strategic Plan: Frontend Utilities, Hooks & Client Libraries

> **Directory**: `frontend/src/lib/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Aria, Quinn, Luna)

---

## 1. Directory Purpose & Scope
`frontend/src/lib/` contains client-side helper libraries, API wrappers, authentication session helpers, master rating algorithms, and styling utility functions.

---

## 2. Component & File Inventory
* `utils.ts`: Tailwind class merging (`clsx` + `tailwind-merge`).
* `masterRating.ts`: Algorithmic vendor/client rating scorer aggregating transaction history, dispute ratios, and payment speed.
* `api.ts`: Fetch client with automatic base URL injection and cookie forwarding.
* `auth.ts`: Client-side JWT session hooks and token decoding.

---

## 3. Identified Problems & Technical Gaps
1. **Fetch Client Reconnection Logic**: If a network request fails due to a transient 5-second backend restart, the fetch client immediately fails without an exponential backoff retry attempt.
2. **Master Rating Re-Calculation**: `masterRating.ts` recalculates scores on every component render rather than memoizing values per entity ID.
3. **CORS / Base URL Handling on LAN**: `api.ts` hardcodes `http://localhost:20203` if `NEXT_PUBLIC_API_URL` is omitted, breaking remote LAN clients.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 14.1: Resilient Fetch Client with Exponential Backoff
* Upgrade `api.ts` with a resilient retry wrapper:
  ```typescript
  export async function resilientFetch(url: string, options: RequestInit = {}, retries = 2) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(url, options);
        if (res.ok || res.status < 500) return res;
      } catch (err) {
        if (attempt === retries) throw err;
        await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 500));
      }
    }
  }
  ```

### Plan 14.2: Dynamic Host Resolution in `api.ts`
* In `api.ts`, dynamically resolve base URL on the client:
  ```typescript
  const API_BASE = typeof window !== 'undefined' 
    ? `${window.location.protocol}//${window.location.hostname}:20203/api/v1`
    : process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:20203/api/v1";
  ```
* Ensures mobile devices connected to `192.168.1.100:20202` automatically query `192.168.1.100:20203` with zero manual configuration.

### Plan 14.3: Memoized Master Rating Cache
* Cache computed rating objects in an in-memory Map with an entity-specific cache key.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement retry loop in `api.ts`.
- [ ] Implement dynamic host resolution in `api.ts`.
- [ ] Memoize master rating score computations.
