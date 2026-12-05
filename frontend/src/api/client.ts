// -----------------------------------------------------------------------------
// API CLIENT — Vedavakya ERP
// Tenant-scoped: feature requests go to /api/v1/{username}/*
// Auth requests go to /api/v1/auth/* (no username required)
//
// To expose to the internet, set NEXT_PUBLIC_API_URL in your .env:
//   NEXT_PUBLIC_API_URL=https://my-tunnel.trycloudflare.com
// -----------------------------------------------------------------------------
import CryptoJS from 'crypto-js';
import { signOut } from 'next-auth/react';
import { nomoClient } from '@/lib/nomo-client';

// ── External host override (Cloudflare tunnel etc.) ──────────────────────────
const EXTERNAL_HOST = process.env.NEXT_PUBLIC_API_URL || '';

// ── Cookie & Role Helpers (7-day persistent session) ──────────────────────────

export function normalizeRole(role?: string | null, fallback = ''): string {
  if (!role) return fallback;
  let cleaned = String(role).trim();
  if (cleaned.includes('.')) {
    cleaned = cleaned.split('.').pop() || cleaned;
  }
  const lowered = cleaned.toLowerCase();
  if (lowered === 'superuser' || lowered === 'super_user' || lowered === 'root') return 'super_user';
  if (lowered === 'administrator' || lowered === 'admin') return 'admin';
  if (lowered === 'account' || lowered === 'accountant') return 'accountant';
  if (lowered === 'owner' || lowered === 'manager' || lowered === 'staff' || lowered === 'viewer' || lowered === 'guest') {
    return lowered;
  }
  return lowered || fallback;
}

export function setCookie(name: string, value: string, days = 7): void {
  if (typeof document === 'undefined') return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(?:^|; )' + encodeURIComponent(name).replace(/[\-\.\+\*]/g, '\\$&') + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

export function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
}

export function markSetupCompletedCache(username?: string | null, days = 7): void {
  if (typeof window === 'undefined') return;
  const userKey = (username || getAuthUsername() || '').trim().toLowerCase();
  sessionStorage.setItem('nomo_me_checked', '1');
  localStorage.setItem('nomo_setup_ok', '1');
  if (userKey) {
    localStorage.setItem(`nomo_setup_ok:${userKey}`, '1');
    setCookie('nomo_setup_user', userKey, days);
  }
  setCookie('nomo_setup_ok', '1', days);
}

export function isSetupCompletedInCache(username?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  const activeUser = (username || getAuthUsername() || '').trim().toLowerCase();
  const cookieUser = (getCookie('nomo_setup_user') || '').trim().toLowerCase();

  // Prevent stale flag from a different user on the same browser
  if (activeUser && cookieUser && activeUser !== cookieUser) {
    return false;
  }
  if (activeUser && localStorage.getItem(`nomo_setup_ok:${activeUser}`) === '1') {
    if (getCookie('nomo_setup_ok') !== '1') {
      setCookie('nomo_setup_ok', '1', 7);
      setCookie('nomo_setup_user', activeUser, 7);
    }
    return true;
  }
  if (getCookie('nomo_setup_ok') === '1' && (!activeUser || !cookieUser || activeUser === cookieUser)) {
    return true;
  }
  if (sessionStorage.getItem('nomo_me_checked') === '1' && (!activeUser || !cookieUser || activeUser === cookieUser)) {
    return true;
  }
  return false;
}

// ── Session management helpers ───────────────────────────────────────────────

/**
 * Called immediately after a successful login response or NextAuth session sync.
 * Stores the token, username, and sticky role in all layers:
 * 1. sessionStorage (in-memory tab)
 * 2. localStorage (persistent with 7-day expiration timestamp)
 * 3. document.cookie (survives browser restarts, used by fetch credentials & proxy)
 */
export function setAuthSession(
  token: string,
  username: string,
  role?: string,
  superUserId?: string | number,
  days = 7
): void {
  if (typeof window === 'undefined') return;

  const cleanUsername = String(username || '').trim();
  const prevUsername = (localStorage.getItem('auth_username') || getCookie('auth_username') || '').trim();
  if (prevUsername && cleanUsername && prevUsername.toLowerCase() !== cleanUsername.toLowerCase()) {
    // Switching user on the same browser — clear previous user's setup cookie
    deleteCookie('nomo_setup_ok');
    deleteCookie('nomo_setup_user');
    sessionStorage.removeItem('nomo_me_checked');
  }

  const normalizedRole = normalizeRole(role);

  // 1. Session Storage
  sessionStorage.setItem('access_token', token);
  sessionStorage.setItem('auth_username', cleanUsername);
  sessionStorage.removeItem('nomo_logged_out');
  if (normalizedRole) sessionStorage.setItem('user_role', normalizedRole);
  if (superUserId) sessionStorage.setItem('super_user_id', String(superUserId));

  // 2. Persistent Local Storage (7-day default session validation)
  const expiresAt = Date.now() + days * 24 * 60 * 60 * 1000;
  localStorage.setItem('access_token', token);
  localStorage.setItem('auth_username', cleanUsername);
  localStorage.setItem('auth_expires_at', String(expiresAt));
  if (normalizedRole) localStorage.setItem('user_role', normalizedRole);
  if (superUserId) localStorage.setItem('super_user_id', String(superUserId));

  // 3. Persistent 7-Day Cookies (token, username, sticky role)
  setCookie('access_token', token, days);
  setCookie('auth_username', cleanUsername, days);
  if (normalizedRole) setCookie('user_role', normalizedRole, days);

  // Re-stamp setup cookie if this specific user previously completed setup
  if (cleanUsername && localStorage.getItem(`nomo_setup_ok:${cleanUsername.toLowerCase()}`) === '1') {
    setCookie('nomo_setup_ok', '1', days);
    setCookie('nomo_setup_user', cleanUsername.toLowerCase(), days);
  }

  // 4. Synchronize Nomo Client State
  try {
    if (nomoClient && typeof nomoClient.saveSession === 'function') {
      nomoClient.saveSession({
        accessToken: token,
        username: cleanUsername,
        role: normalizedRole || undefined,
        superUserId,
        expiresAt,
      });
    }
  } catch {
    // Non-fatal
  }
}

/**
 * Returns the active authentication token from:
 * 1. sessionStorage
 * 2. localStorage (if 7-day expiration not reached)
 * 3. Cookie access_token
 */
export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;

  // Primary: sessionStorage
  const sessionTok = sessionStorage.getItem('access_token');
  if (sessionTok) return sessionTok;

  // Secondary: localStorage if within 7 days
  const rawExpires = localStorage.getItem('auth_expires_at');
  const expiresAt = rawExpires ? Number(rawExpires) : 0;
  const localTok = localStorage.getItem('access_token');
  if (localTok) {
    if (expiresAt > 0 && Date.now() >= expiresAt) {
      // Cached 7-day session expired cleanly
      localStorage.removeItem('access_token');
      localStorage.removeItem('auth_expires_at');
    } else {
      // Re-hydrate sessionStorage + sticky role
      sessionStorage.setItem('access_token', localTok);
      const u = localStorage.getItem('auth_username');
      if (u) sessionStorage.setItem('auth_username', u);
      const r = normalizeRole(localStorage.getItem('user_role') || getCookie('user_role'));
      if (r) sessionStorage.setItem('user_role', r);
      const s = localStorage.getItem('super_user_id');
      if (s) sessionStorage.setItem('super_user_id', s);
      return localTok;
    }
  }

  // Tertiary: document cookie
  const cookieTok = getCookie('access_token');
  if (cookieTok) {
    sessionStorage.setItem('access_token', cookieTok);
    const u = getCookie('auth_username');
    if (u) sessionStorage.setItem('auth_username', u);
    const r = normalizeRole(getCookie('user_role'));
    if (r) sessionStorage.setItem('user_role', r);
    return cookieTok;
  }

  return null;
}

/**
 * Returns the stored username (tenant owner) or null if not logged in.
 */
export function getAuthUsername(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    sessionStorage.getItem('auth_username') ||
    localStorage.getItem('auth_username') ||
    getCookie('auth_username')
  );
}

/**
 * Returns sticky normalized role from sessionStorage -> localStorage -> cookie -> JWT payload.
 */
export function getAuthRole(): string | null {
  if (typeof window === 'undefined') return null;
  const stored =
    sessionStorage.getItem('user_role') ||
    localStorage.getItem('user_role') ||
    getCookie('user_role');
  if (stored) return normalizeRole(stored);

  const token = getAuthToken();
  if (token) {
    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1]));
        const jwtRole = normalizeRole(payload?.app_metadata?.role || payload?.role);
        if (jwtRole) return jwtRole;
      }
    } catch {
      // ignore malformed token
    }
  }
  return null;
}

/**
 * Called on logout. Clears all session, local, and cookie state.
 */
export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;

  sessionStorage.removeItem('access_token');
  sessionStorage.removeItem('auth_username');
  sessionStorage.removeItem('user_role');
  sessionStorage.removeItem('user_id');
  sessionStorage.removeItem('super_user_id');

  localStorage.removeItem('access_token');
  localStorage.removeItem('auth_username');
  localStorage.removeItem('auth_expires_at');
  localStorage.removeItem('user_role');
  localStorage.removeItem('user_id');
  localStorage.removeItem('super_user_id');

  deleteCookie('access_token');
  deleteCookie('auth_username');
  deleteCookie('user_role');
  deleteCookie('nomo_setup_ok');
  deleteCookie('nomo_setup_user');
  sessionStorage.removeItem('nomo_me_checked');
  try {
    if (nomoClient && typeof nomoClient.clearSession === 'function') {
      nomoClient.clearSession();
    }
  } catch {
    // Non-fatal
  }
}

export async function logoutUser(callbackUrl = '/login'): Promise<void> {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem('nomo_logged_out', '1');
  }
  clearAuthSession();
  try {
    await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
  } catch {
    // Best-effort cookie clear on backend
  }
  await signOut({ callbackUrl });
}

// ── URL builders ─────────────────────────────────────────────────────────────

/**
 * Base for FEATURE routes: /api/v1/{username}
 * Falls back to legacy /api/v1 if not logged in (e.g. during SSR or before login).
 */
function getBase(): string {
  const prefix = '/api/v1';
  return EXTERNAL_HOST ? `${EXTERNAL_HOST}${prefix}` : prefix;
}

/**
 * Base for AUTH routes: always /api/v1/auth — no username in path.
 */
function getAuthBase(): string {
  const prefix = '/api/v1/auth';
  return EXTERNAL_HOST ? `${EXTERNAL_HOST}${prefix}` : prefix;
}

// ── Core request function ─────────────────────────────────────────────────────

/**
 * @param path    - Route path (e.g. '/clients', '/quotes/5')
 * @param options - Standard fetch RequestInit
 * @param useAuthBase - Set true for auth routes (/auth/login etc.)
 */
async function request<T>(path: string, options?: RequestInit, useAuthBase = false): Promise<T> {
  const isAuth = useAuthBase || path.startsWith('/auth');
  const base = isAuth ? getAuthBase() : getBase();
  const cleanPath = (isAuth && path.startsWith('/auth')) ? path.replace(/^\/auth/, '') : path;
  const token = getAuthToken();
  const method = (options?.method || 'GET').toUpperCase();
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  const reqId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2);
  const headers: Record<string, string> = { 
    'Content-Type': 'application/json', 
    'Accept-Encoding': 'gzip, deflate, br',
    'X-Request-ID': reqId,
    'X-Nomo-Client-Seal': nomoClient.getClientSeal(),
    ...options?.headers as any 
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let rawStrBody: string | null = null;
  if (options?.body) {
    if (typeof options.body === 'string') {
      rawStrBody = options.body;
    } else if (typeof options.body === 'object' && !(options.body instanceof FormData)) {
      rawStrBody = JSON.stringify(options.body);
    }
  }

  let finalBody = options?.body;
  if (rawStrBody) {
     const enableNomoEncrypt = process.env.NEXT_PUBLIC_ENABLE_NOMO_ENCRYPTION === 'true';
     if (enableNomoEncrypt && isMutation && !(options?.body instanceof FormData)) {
       headers['X-Nomo-Encrypted'] = 'true';
       headers['X-Payload-Checksum'] = CryptoJS.SHA256(rawStrBody).toString();
       finalBody = nomoClient.encryptPayload(rawStrBody);
     } else {
       finalBody = rawStrBody;
     }
  }

  const formattedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  const res = await fetch(`${base}${formattedPath}`, {
    credentials: 'include',
    cache: 'no-store',
    ...options,
    headers,
    body: finalBody,
  });

  if (!res.ok) {
    if (res.status === 401 && !path.includes('/login')) {
      clearAuthSession();
      signOut({ callbackUrl: '/login' });
      throw new Error('Session expired');
    }
    if (res.status === 428 && typeof window !== 'undefined' && !window.location.pathname.startsWith('/setup')) {
      deleteCookie('nomo_setup_ok');
      sessionStorage.removeItem('nomo_me_checked');
      window.location.href = '/setup';
      throw new Error('Organization setup required');
    }

    const contentType = res.headers.get('content-type') || '';
    const errorText = await res.text();

    const formatDetail = (detail: any, fallback: string) => {
      if (!detail) return fallback;
      if (typeof detail === 'string') return detail;
      if (Array.isArray(detail)) {
        return detail
          .map((d: any) => (typeof d === 'string' ? d : d.msg || d.detail || JSON.stringify(d)))
          .join(', ');
      }
      if (typeof detail === 'object') return detail.msg || JSON.stringify(detail);
      return String(detail);
    };

    if (contentType.includes('text/plain') && errorText) {
      try {
        const decryptedJson = (nomoClient?.decryptPayload?.(errorText) ?? errorText) as string;
        const parsed = JSON.parse(decryptedJson);
        throw new Error(`[${path}] ${formatDetail(parsed.detail, decryptedJson as string)}`);
      } catch (e: any) {
        if (e.message && !e.message.includes('Unexpected token') && !e.message.includes('JSON')) throw e;
      }
    }

    try {
      const parsed = JSON.parse(errorText);
      throw new Error(`[${path}] ${formatDetail(parsed.detail, `Request failed with status ${res.status}`)}`);
    } catch (e: any) {
      if (e.message && e.message !== errorText && !e.message.includes('Unexpected token') && !e.message.includes('JSON')) throw e;
      const msg = errorText.startsWith('<') ? `Server Error (${res.status})` : (errorText || `Request failed with status ${res.status}`);
      throw new Error(msg);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  const isResponseEncrypted = res.headers.get('x-nomo-encrypted') === 'true' || res.headers.get('x-encrypted') === '1';
  if (isResponseEncrypted && (contentType.includes('text/plain') || contentType.includes('application/octet-stream'))) {
    const encryptedResponse = await res.text();
    if (!encryptedResponse) return {} as T;
    return nomoClient.decryptPayload<T>(encryptedResponse);
  }

  return res.json();
}

// ── Auth-specific request: always uses /api/v1/auth/* (no username) ────────────
function authRequest<T>(path: string, options?: RequestInit): Promise<T> {
  return request<T>(path, options, true);
}


export const api = {
  // Dashboard
  getStats: () => request<any>('/dashboard/'),
  getNotifications: () => request<any[]>('/dashboard/notifications/recent'),

  // Settings & System
  getSettings: () => request<any>('/settings'),
  updateSettings: (body: object) => request<any>('/settings', { method: 'PUT', body: JSON.stringify(body) }),
  getNomoStatus: () => request<any>('/settings/nomo-status'),
  getDatabaseOverview: () => request<any>('/database/overview'),
  triggerBackup: () => request<any>('/backups/create', { method: 'POST' }),
  listBackups: () => request<any[]>('/backups'),
  restoreBackup: (filename: string) => request<any>(`/backups/restore/${encodeURIComponent(filename)}`, { method: 'POST' }),
  uploadLogo: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/settings/upload-logo`, {
      method: 'POST',
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData
    });
    if (!res.ok) throw new Error('Failed to upload logo');
    return res.json();
  },
  uploadSignature: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/settings/signature`, {
      method: 'POST',
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData
    });
    if (!res.ok) throw new Error('Failed to upload signature');
    return res.json();
  },
  uploadPartyDocument: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/parties/upload-doc`, {
      method: 'POST',
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData
    });
    if (!res.ok) throw new Error('Failed to upload document');
    return res.json();
  },
  uploadProductImage: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/inventory/upload-image`, {
      method: 'POST',
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData
    });
    if (!res.ok) throw new Error('Failed to upload product image');
    return res.json();
  },
  uploadProductDocument: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/inventory/upload-doc`, {
      method: 'POST',
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData
    });
    if (!res.ok) throw new Error('Failed to upload product document');
    return res.json();
  },

  // ==========================
  // ERP SCM (Procurement & Vendors)
  // ==========================
  getVendors: (limit = 500, search?: string) => {
    const q = new URLSearchParams({ party_type: 'VENDOR', limit: String(limit) });
    if (search && search.trim()) q.set('search', search.trim());
    return request<any[]>(`/parties?${q.toString()}`);
  },
  getVendor: (id: string) => request<any>(`/parties/${id}`),
  createVendor: (body: object) => request('/parties', { method: 'POST', body: JSON.stringify({ ...body, party_type: 'Supplier' }) }),
  updateVendor: (id: string, body: object) => request(`/parties/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  getPurchaseOrders: () => request<any[]>('/purchases'),
  getPurchaseOrder: (id: string) => request<any>(`/purchases/${id}`),
  createPurchaseOrder: (body: object) => request('/purchases', { method: 'POST', body: JSON.stringify(body) }),
  
  getSupplierQuotations: () => request<any[]>('/supplier-quotations'),
  getSupplierQuotation: (id: string) => request<any>(`/supplier-quotations/${id}`),
  createSupplierQuotation: (body: object) => request('/supplier-quotations', { method: 'POST', body: JSON.stringify(body) }),
  updateSupplierQuotation: (id: string, body: object) => request(`/supplier-quotations/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  
  getPurchaseReceipts: () => request<any[]>('/purchase-receipts'),
  getPurchaseReceipt: (id: string) => request<any>(`/purchase-receipts/${id}`),
  createPurchaseReceipt: (body: object) => request('/purchase-receipts', { method: 'POST', body: JSON.stringify(body) }),
  updatePurchaseReceipt: (id: string, body: object) => request(`/purchase-receipts/${id}`, { method: 'PUT', body: JSON.stringify(body) }),

  getSalesOrders: () => request<any[]>('/sales-orders'),
  getSalesOrder: (id: string) => request<any>(`/sales-orders/${id}`),
  createSalesOrder: (body: object) => request('/sales-orders', { method: 'POST', body: JSON.stringify(body) }),
  updateSalesOrder: (id: string, body: object) => request(`/sales-orders/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  
  getDeliveryNotes: () => request<any[]>('/delivery-notes'),
  getDeliveryNote: (id: string) => request<any>(`/delivery-notes/${id}`),
  createDeliveryNote: (body: object) => request('/delivery-notes', { method: 'POST', body: JSON.stringify(body) }),
  updateDeliveryNote: (id: string, body: object) => request(`/delivery-notes/${id}`, { method: 'PUT', body: JSON.stringify(body) }),

  getCreditNotes: () => request<any[]>('/credit-notes'),
  getCreditNote: (id: string) => request<any>(`/credit-notes/${id}`),
  createCreditNote: (body: object) => request('/credit-notes', { method: 'POST', body: JSON.stringify(body) }),
  updateCreditNote: (id: string, body: object) => request(`/credit-notes/${id}`, { method: 'PUT', body: JSON.stringify(body) }),

  getDebitNotes: () => request<any[]>('/debit-notes'),
  getDebitNote: (id: string) => request<any>(`/debit-notes/${id}`),
  createDebitNote: (body: object) => request('/debit-notes', { method: 'POST', body: JSON.stringify(body) }),
  updateDebitNote: (id: string, body: object) => request(`/debit-notes/${id}`, { method: 'PUT', body: JSON.stringify(body) }),

  getPurchaseInvoices: () => request<any[]>('/purchases'),
  getPurchaseInvoice: (id: string) => request<any>(`/purchases/${id}`),
  createPurchaseInvoice: (body: object) => request('/purchases', { method: 'POST', body: JSON.stringify(body) }),
  updatePurchaseInvoice: (id: string, body: object) => request(`/purchases/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  updatePurchaseOrder: (id: string, body: object) => request(`/purchases/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  receivePurchaseOrder: (poId: string) => request(`/scm/purchase-orders/${poId}/receive`, { method: 'POST' }),
  checkVoucher: (type: string, series: string, voucher_no: string) => request<any>(`/validation/check-voucher?type=${type}&series=${series}&voucher_no=${voucher_no}`),
  downloadPurchaseInvoicePDF: async (invoiceId: string) => {
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/purchases/${invoiceId}/pdf`, {
      method: 'GET',
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error('Failed to download PDF');
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },
  downloadPOPDF: async (poId: string) => {
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/scm/purchase-orders/${poId}/pdf`, {
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error('Failed to download PDF');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    return url;
  },
  downloadSOPDF: async (soId: string) => {
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/sales-orders/${soId}/pdf`, {
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error('Failed to download PDF');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    return url;
  },

  // ==========================
  // ERP FINANCE (Ledger)
  // ==========================
  getAccountGroups: () => request<any[]>('/finance/account-groups'),
  getLedgerAccounts: () => request<any[]>('/finance/ledger'),
  createLedgerAccount: (body: object) => request('/finance/ledger', { method: 'POST', body: JSON.stringify(body) }),
  getInvoiceJournal: (invoiceId: string, journalEntryId?: string) =>
    journalEntryId
      ? request<any>(`/accounting/journals/${encodeURIComponent(journalEntryId)}`)
      : request<any[]>(`/accounting/journals?reference_type=SALES_INVOICE&reference_id=${encodeURIComponent(invoiceId)}`),
  getJournalEntries: () => request<any[]>('/finance/journal'),
  createJournalEntry: (body: object) => request('/finance/journal', { method: 'POST', body: JSON.stringify(body) }),
  submitJournalEntry: (id: string) => request(`/finance/journal/${id}/submit`, { method: 'POST' }),
  getDashboardReports: () => request<any>('/finance/reports/dashboard'),
  getTopCustomers: () => request<any>('/analytics/top-customers'),
  getAgedReceivables: () => request<any>('/analytics/aged-receivables'),
  getMasterRating: () => request<any>('/analytics/master-rating'),
  getRevenueTrend: (months = 6) => request<any[]>(`/analytics/revenue-trend?months=${months}`),

  // Cheques
  getCheques: () => request<any[]>('/cheques/'),
  createCheque: (body: object) => request('/cheques/', { method: 'POST', body: JSON.stringify(body) }),
  updateCheque: (id: string, body: object) => request(`/cheques/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  getFinancialStatements: () => request<any>('/finance/reports/statements'), // Legacy mock
  getProfitAndLoss: (start_date?: string, end_date?: string) => request<any>(`/accounting/profit-and-loss${start_date ? `?start_date=${start_date}&end_date=${end_date}` : ''}`),
  getBalanceSheet: (start_date?: string, end_date?: string) => request<any>(`/accounting/balance-sheet${start_date ? `?start_date=${start_date}&end_date=${end_date}` : ''}`),
  getTrialBalance: (as_of_date?: string) => request<any>(`/accounting/trial-balance${as_of_date ? `?as_of_date=${as_of_date}` : ''}`),
  reconcilePayment: (body: { invoice_id: string; amount: number; payment_date?: string; payment_mode?: string; reference_no?: string }) => request<any>('/accounting/reconcile', { method: 'POST', body: JSON.stringify(body) }),
  reconcileBankFeed: (body: { statement_entries: any[] }) => request<any>('/accounting/reconcile-bank-feed', { method: 'POST', body: JSON.stringify(body) }),
  getAccountRunningBalance: (accountId: string) => request<any>(`/accounting/accounts/${accountId}/running-balance`),
  importDesktopMigration: (payload: any) => request<any>('/migration/desktop', { method: 'POST', body: JSON.stringify(payload) }),
  getGSTR1: (start_date?: string, end_date?: string) => request<any>(`/gst/gstr1${start_date ? `?start_date=${start_date}&end_date=${end_date}` : ''}`),
  getGSTR3B: (start_date?: string, end_date?: string) => request<any>(`/gst/gstr3b${start_date ? `?start_date=${start_date}&end_date=${end_date}` : ''}`),
  getAgingReport: () => request<any[]>('/finance/reports/aging'),
  getPartyLedger: (party_id: string) => request<any[]>(`/accounting/reports/party-ledger/${party_id}`),
  getPaymentVouchers: () => request<any[]>('/finance/payments'),
  createPaymentVoucher: (body: object) => request('/finance/payments', { method: 'POST', body: JSON.stringify(body) }),

  // Customers / Parties (v1)
  getCustomers:   (limit = 500, search?: string) => {
    const q = new URLSearchParams({ party_type: 'CUSTOMER', limit: String(limit) });
    if (search && search.trim()) q.set('search', search.trim());
    return request<any[]>(`/parties?${q.toString()}`);
  },
  createCustomer: (body: object) => request('/parties', { method: 'POST', body: JSON.stringify(body) }),
  autofetchGSTIN: (gstin: string) => request<any>(`/parties/verify-gstin/${encodeURIComponent(gstin)}`),
  getCustomer:    (id: string) => request<any>(`/parties/${id}`),
  updateCustomer: (id: string, body: object) => request(`/parties/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  verifyGSTIN:    (gstin: string) => request<any>(`/gst/verify/${gstin}`),
  verifyGstinChecksum: (gstin: string) => request<any>(`/parties/verify-gstin/${encodeURIComponent(gstin)}`),

  getClients: (limit = 500, search?: string) => {
    const q = new URLSearchParams({ limit: String(limit) });
    if (search && search.trim()) q.set('search', search.trim());
    return request<any[]>(`/parties?${q.toString()}`);
  },
  getParties: (partyType?: string, limit = 500, search?: string) => {
    const q = new URLSearchParams({ limit: String(limit) });
    if (partyType) q.set('party_type', partyType);
    if (search && search.trim()) q.set('search', search.trim());
    return request<any[]>(`/parties?${q.toString()}`);
  },
  getNextPartyCode: (partyType = 'Customer') => request<{ party_code: string }>(`/parties/next-code?party_type=${encodeURIComponent(partyType)}`),
  createClient: (body: object) => request('/parties', { method: 'POST', body: JSON.stringify(body) }),
  updateClient: (id: string | number, body: object) => request(`/parties/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteClient: (id: string | number) => request(`/parties/${id}`, { method: 'DELETE' }),

  // Employees & Access Governance
  getEmployees: () => request<any[]>('/employees/'),
  getAllUsers: () => request<any[]>('/employees/all'),
  getEmployeeRoles: () => request<{ roles: any[]; permissions: Record<string, Record<string, string[]>> }>('/employees/roles'),
  updateEmployeeRole: (userId: string, role: string) => request(`/employees/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  updateEmployeeRateLimit: (userId: string, rpm: number | null) => request(`/employees/${userId}/rate-limit`, { method: 'PUT', body: JSON.stringify({ rpm }) }),
  revokeEmployeeSession: (userId: string) => request(`/employees/${userId}/revoke-session`, { method: 'POST' }),
  deactivateUser: (userId: string, deactivated_at?: string) => request(`/employees/${userId}/deactivate`, { method: 'PATCH', body: JSON.stringify({ deactivated_at }) }),
  activateUser: (userId: string) => request(`/employees/${userId}/activate`, { method: 'PATCH' }),
  changePassword: (userId: string, newPassword: string) => request(`/employees/${userId}/password`, { method: 'PATCH', body: JSON.stringify({ new_password: newPassword }) }),
  resetUserPassword: (userId: string) => request(`/employees/${userId}/reset-password`, { method: 'POST' }),
  setSecondaryUsername: (userId: string, secondary_username: string) => request(`/employees/${userId}/secondary-username`, { method: 'PATCH', body: JSON.stringify({ secondary_username }) }),
  toggleEmployeeStatus: (id: string) => request(`/employees/${id}/status`, { method: 'PATCH' }),
  getSessions: () => authRequest<{ sessions: any[]; rate_limit: any }>('/sessions'),
  revokeSession: (sessionId: string) => authRequest(`/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),
  revokeAllSessions: (userId?: number) => authRequest('/sessions/revoke-all', { method: 'POST', body: JSON.stringify(userId ? { user_id: userId } : {}) }),

  // Generic helpers (used by some pages)
  get: <T = any>(path: string) => request<T>(path),
  post: <T = any>(path: string, body?: any) => request<T>(path, { method: 'POST', body: typeof body === 'string' ? body : (body ? JSON.stringify(body) : undefined) }),
  put: <T = any>(path: string, body: object) => request<T>(path, { method: 'PUT', body: typeof body === 'string' ? body : JSON.stringify(body) }),
  delete: <T = any>(path: string) => request<T>(path, { method: 'DELETE' }),
  request: <T = any>(path: string, init?: RequestInit) => request<T>(path, init),
  registerEmployee:(body: object) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  renewLicense: (body: object) => request('/auth/renew-key', { method: 'POST', body: JSON.stringify(body) }),

  // Attendance
  getTodayAttendance: () => request<any[]>('/attendance/today'),
  getAttendance:  (empId: string) => request<any[]>(`/attendance/employee/${empId}`),
  punchIn:  (body: object) => request('/attendance/punch-in',  { method: 'POST', body: JSON.stringify(body) }),
  punchOut: (body: object) => request('/attendance/punch-out', { method: 'POST', body: JSON.stringify(body) }),
  addManualAttendance: (body: object) => request('/attendance/manual', { method: 'POST', body: JSON.stringify(body) }),
  downloadAttendancePDF: async (empId: string) => {
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/attendance/${empId}/pdf`, {
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error('Failed to download PDF');
    const blob = await res.blob();
    return window.URL.createObjectURL(blob);
  },

  // RMA
  getRMA:          () => request<any[]>('/rma/'),
  createRMA:       (body: object) => request('/rma/', { method: 'POST', body: JSON.stringify(body) }),
  updateRMAStatus: (id: string, status: string) => request(`/rma/${id}/status?new_status=${status}`, { method: 'PATCH' }),

  // Jobs & Dispatch
  getJobs:   () => request<any[]>('/jobs/'),
  getJob:    (id: string) => request<any>(`/jobs/${id}`),
  createJob: (body: object) => request('/jobs/', { method: 'POST', body: JSON.stringify(body) }),
  assignJob: (jobId: string, empId: string) => request(`/jobs/${jobId}/assign?employee_id=${empId}`, { method: 'PATCH' }),
  cancelJob: (jobId: string) => request(`/jobs/${jobId}/cancel`, { method: 'PATCH' }),
  closeJob:  (body: object) => request('/jobs/close', { method: 'POST', body: JSON.stringify(body) }),

  // Assets
  getAssets:      () => request<any[]>('/assets/'),
  createAsset:    (body: object) => request('/assets/', { method: 'POST', body: JSON.stringify(body) }),
  updateAssetStatus:(id: string, status: string) => request(`/assets/${id}/status?new_status=${status}`, { method: 'PATCH' }),

  // Auth with 7-Day Persistent Session Support
  login: async (username: string, password: string, license_key?: string, remember_me: boolean = true) => {
    const res = await authRequest<any>('/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, license_key, remember_me }),
    });
    if (res && res.access_token) {
      setAuthSession(res.access_token, res.username || username, res.role, res.super_user_id, remember_me ? 7 : 1);
      if (res.setup_required === false) {
        markSetupCompletedCache(res.username || username, remember_me ? 7 : 1);
      } else if (res.setup_required === true) {
        deleteCookie('nomo_setup_ok');
        sessionStorage.removeItem('nomo_me_checked');
      }
    }
    return res;
  },
  register: (body: object) => authRequest('/register', { method: 'POST', body: JSON.stringify(body) }),
  getAuthLogs: () => authRequest<any[]>('/logs'),

  // Invoices (v1)
  getInvoices: (limit = 100, offset = 0, status?: string, search?: string) => {
    const q = new URLSearchParams();
    const safeLimit = Math.min(Math.max(limit || 50, 1), 1000);
    q.set('limit', String(safeLimit));
    if (offset) q.set('offset', String(offset));
    if (status && status !== 'ALL') q.set('status', status);
    if (search) q.set('search', search);
    const qs = q.toString();
    return request<any[]>(`/sales/invoices${qs ? `?${qs}` : ''}`);
  },
  getInvoice: (id: string) => request<any>(`/sales/invoices/${id}`),
  computeTaxPreview: (items: any[], placeOfSupply?: string, clientGstin?: string) => request<any>('/sales/compute-tax', { method: 'POST', body: JSON.stringify({ items, place_of_supply: placeOfSupply, client_gstin: clientGstin }) }),
  createInvoice: (body: object) => request('/sales/invoices', { method: 'POST', body: JSON.stringify(body) }),
  updateInvoice: (id: string, body: object) => request(`/sales/invoices/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  postInvoice: (invoiceId: string) => request(`/sales/invoices/${invoiceId}/post`, { method: 'POST' }),
  updateInvoiceStatus: (invoiceId: string, status: string) => request(`/sales/invoices/${invoiceId}/status?status=${status}`, { method: 'PATCH' }),
  convertInvoice: (invoiceId: string) => request(`/sales/invoices/${invoiceId}/convert`, { method: 'PATCH' }),
  downloadInvoicePDF: async (
    invoiceId: string,
    templateType: string = 'tax_invoice',
    paperSize: string = 'A4',
    copyType: string = 'ORIGINAL',
  ) => {
    const token = getAuthToken();
    const qs = new URLSearchParams({
      template: templateType,
      paper: paperSize,
      copy: copyType,
    }).toString();
    const res = await fetch(`${getBase()}/sales/invoices/${invoiceId}/print?${qs}`, {
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error('Failed to download PDF');
    const blob = await res.blob();
    return window.URL.createObjectURL(blob);
  },

  // Quotations (v1)
  getQuotationMetrics: () => request<{
    total_pipeline_value: number;
    total_pipeline_count: number;
    stages: Array<{
      stage: string;
      label: string;
      count: number;
      total_amount: number;
      formatted_amount: string;
    }>;
  }>('/quotations/metrics'),
  getQuotations: (params?: { clientId?: number | string; status?: string; search?: string; limit?: number; offset?: number }) => {
    const q = new URLSearchParams();
    if (params?.clientId) q.set('party_id', String(params.clientId));
    if (params?.status && params.status !== 'ALL') q.set('status', params.status);
    if (params?.search) q.set('search', params.search);
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.offset) q.set('offset', String(params.offset));
    const qs = q.toString();
    return request<any[]>(`/quotations${qs ? `?${qs}` : ''}`);
  },
  getClientQuotations: (clientId: number | string) => request<any[]>(`/quotations?party_id=${clientId}`),
  getQuotation: (id: string) => request<any>(`/quotations/${id}`),
  createQuotation: (body: object) => request('/quotations', { method: 'POST', body: JSON.stringify(body) }),
  updateQuotation: (id: string, body: object) => request(`/quotations/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateQuotationStatus: (id: string, status: string) => request(`/quotations/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  updateQuotationStage: (id: string, status: string) => request<any>(`/quotations/${id}/stage`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  convertQuotationToSale: (id: string) => request(`/quotations/${id}/convert-to-invoice`, { method: 'POST' }),
  convertQuotationToInvoice: (id: string) => request(`/quotations/${id}/convert-to-invoice`, { method: 'POST' }),
  getQuotationTemplates: () => request<any[]>('/template'),
  createQuotationTemplate: (body: object) => request('/template', { method: 'POST', body: JSON.stringify(body) }),
  downloadQuotationPDF: async (
    quoteId: string,
    templateType: string = 'vyavastha',
    paperSize: string = 'A4',
  ) => {
    const q = new URLSearchParams();
    if (templateType) q.set('template', templateType);
    if (paperSize) q.set('paper', paperSize);
    const query = q.toString() ? `?${q.toString()}` : '';
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/quotations/${quoteId}/print${query}`, {
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error('Failed to download PDF');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    return url;
  },

  // Print Governance, Multi-Template Field Config, RBAC & Vault
  getPrintSettingsOverview: () => request<any>('/settings/print/overview'),
  updateCompanyPrintProfile: (body: object) =>
    request<any>('/settings/print/company-profile', { method: 'PUT', body: JSON.stringify(body) }),
  updateFieldPrintConfig: (fieldKey: string, body: object) =>
    request<any>(`/settings/print/fields/${encodeURIComponent(fieldKey)}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateRolePrintPolicies: (policies: any[]) =>
    request<any>('/settings/print/roles', { method: 'PUT', body: JSON.stringify({ policies }) }),
  uploadPrintAsset: async (assetType: 'logo' | 'signature' | 'stamp' | 'letterhead', file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/settings/print/upload-asset?asset_type=${encodeURIComponent(assetType)}`, {
      method: 'POST',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(errText || `Failed to upload ${assetType}`);
    }
    return res.json();
  },
  deletePrintAsset: (assetType: 'logo' | 'signature' | 'stamp' | 'letterhead') =>
    request<any>(`/settings/print/assets/${encodeURIComponent(assetType)}`, { method: 'DELETE' }),
  fetchPrintAssetBlobUrl: async (assetType: 'logo' | 'signature' | 'stamp' | 'letterhead') => {
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/settings/print/assets/${encodeURIComponent(assetType)}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return window.URL.createObjectURL(blob);
  },
  getFieldPrintOptions: (apiBasePath: string) =>
    request<any>(`${apiBasePath.replace(/\/$/, '')}/print-options`),
  listVaultFiles: (fieldKey?: string, limit = 100) => {
    const q = new URLSearchParams();
    if (fieldKey && fieldKey !== 'ALL') q.set('field_key', fieldKey);
    q.set('limit', String(limit));
    return request<any[]>(`/documents/vault/files?${q.toString()}`);
  },
  listEntityVaultVersions: (entityType: string, entityId: string) =>
    request<any[]>(`/documents/vault/entity/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`),
  downloadVaultAttachmentBlob: async (attachmentId: string) => {
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/documents/vault/download/${encodeURIComponent(attachmentId)}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to download vault file');
    const blob = await res.blob();
    return {
      url: window.URL.createObjectURL(blob),
      sha256: res.headers.get('X-Document-SHA256') || '',
      version: res.headers.get('X-Document-Version') || '',
    };
  },
  deleteVaultAttachment: (attachmentId: string) =>
    request<any>(`/documents/vault/${encodeURIComponent(attachmentId)}`, { method: 'DELETE' }),
  listPrintAuditLogs: (entityType?: string, limit = 100) => {
    const q = new URLSearchParams();
    if (entityType && entityType !== 'ALL') q.set('entity_type', entityType);
    q.set('limit', String(limit));
    return request<any[]>(`/documents/audit-logs?${q.toString()}`);
  },

  // Tenders
  getTenders: () => request<any[]>('/tenders/'),
  getTender: (id: string) => request<any>(`/tenders/${id}`),
  createTender: (body: object) => request('/tenders/', { method: 'POST', body: JSON.stringify(body) }),
  updateTender: (id: string, body: object) => request(`/tenders/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateTenderStatus: (id: string, status: string) => request(`/tenders/${id}/status?status=${status}`, { method: 'PATCH' }),
  downloadTenderPDF: async (tenderId: string) => {
    const token = getAuthToken();
    const res = await fetch(`${getBase()}/tenders/${tenderId}/pdf`, {
      credentials: 'include',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error('Failed to download PDF');
    const blob = await res.blob();
    return window.URL.createObjectURL(blob);
  },

  // Inventory (v1)
  getItems: (limit = 500, search?: string) => {
    const q = new URLSearchParams({ limit: String(limit) });
    if (search && search.trim()) q.set('search', search.trim());
    return request<any[]>(`/inventory/items?${q.toString()}`);
  },
  getItem: (id: string) => request<any>(`/inventory/items/${id}`),
  addItem: (body: object) => request('/inventory/items', { method: 'POST', body: JSON.stringify(body) }),
  getProducts: (limit = 500, search?: string) => {
    const q = new URLSearchParams({ limit: String(limit) });
    if (search && search.trim()) q.set('search', search.trim());
    return request<any[]>(`/inventory/items?${q.toString()}`);
  },
  getProduct: (id: string | number) => request<any>(`/inventory/items/${id}`),
  createProduct: (body: object) => request('/inventory/items', { method: 'POST', body: JSON.stringify(body) }),
  updateProduct: (id: string | number, body: object) => request(`/inventory/items/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteProduct: (id: string | number) => request(`/inventory/items/${id}`, { method: 'DELETE' }),
  scanItemBarcode: (barcode: string) => request<any>('/inventory/items/scan', { method: 'POST', body: JSON.stringify({ barcode }) }),
  adjustStock: (itemId: string, newStock: number) => request(`/inventory/adjustments`, { method: 'POST', body: JSON.stringify({ item_id: itemId, quantity: newStock }) }),
  getVanStock: () => request<any[]>('/inventory/vanstock'),
  getEmployeeVanStock: (empId: string) => request<any[]>(`/inventory/vanstock/${empId}`),
  transferStock: (empId: string, itemId: string, quantity: number) => request(`/inventory/vanstock/transfer?employee_id=${empId}&item_id=${itemId}&quantity=${quantity}`, { method: 'POST' }),

  // E-Invoicing (Phase 6)
  generateIRN: (invoiceId: string) => request<any>(`/invoices/${invoiceId}/generate-irn`, { method: 'POST' }),
  generateEWayBill: (invoiceId: string) => request<any>(`/invoices/${invoiceId}/generate-ewaybill`, { method: 'POST' }),
  
  // Audit Logs (Phase 6)
  getAuditLogs: () => request<any[]>('/audit/'),

  // HR & Payroll
  getHREmployees: () => request<any[]>('/hr/employees'),
  updateEmployeePayroll: (id: string, payload: any) => request(`/hr/employees/${id}/payroll`, { method: 'PUT', body: JSON.stringify(payload) }),
  getSalarySlips: (month?: number, year?: number) => {
    let url = '/hr/salary-slips';
    if (month && year) url += `?month=${month}&year=${year}`;
    return request<any[]>(url);
  },
  generateSalarySlips: (month: number, year: number) => request(`/hr/salary-slips/generate?month=${month}&year=${year}`, { method: 'POST' }),
  // Dashboard & Executive KPIs
  getDashboardStats: () => request<any>('/dashboard/'),
  getRecentNotifications: () => request<any[]>('/dashboard/notifications/recent'),

  // Local Sub-1B AI Assistance (Optional, Zero-Load — nomo ai)
  getAiStatus: () => request<any>('/ai/status'),
  getAiModels: () => request<any[]>('/ai/models'),
  getAiMemory: (userId?: string) =>
    request<{
      assistant_name: string;
      department_label: string;
      tone: string;
      industry_domain: string;
      custom_rules: string[];
      learned_terms: Record<string, string>;
    }>(`/ai/memory${userId ? `?user_id=${encodeURIComponent(userId)}` : ''}`),
  saveAiMemory: (data: object, userId?: string) =>
    request<any>(`/ai/memory${userId ? `?user_id=${encodeURIComponent(userId)}` : ''}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  resetAiMemory: (userId?: string) =>
    request<any>(`/ai/memory${userId ? `?user_id=${encodeURIComponent(userId)}` : ''}`, {
      method: 'DELETE',
    }),
  getAiVariations: (text: string, fieldType = 'item_name', model?: string) =>
    request<{ original: string; simple: string; professional: string; enhanced: string; ai_offline?: boolean }>(
      '/ai/variations',
      { method: 'POST', body: JSON.stringify({ text, field_type: fieldType, model }) }
    ),
  generateAiSow: (itemsSummary: string, projectTitle = '', model?: string) =>
    request<{ scope_of_work: string }>('/ai/generate-sow', {
      method: 'POST',
      body: JSON.stringify({ items_summary: itemsSummary, project_title: projectTitle, model })
    }),
  copilotChat: (query: string, erpContext?: any, model?: string) =>
    request<{ reply: string }>('/ai/copilot-chat', {
      method: 'POST',
      body: JSON.stringify({ query, erp_context: erpContext, model })
    }),

  // System Settings (at top)
};

export default api;



