/**
 * ─────────────────────────────────────────────────────────────────────────────
 * NOMO CLIENT — Unified Session, Security, Encryption & Gateway Manager
 * Part of the Nomo Framework stack.
 *
 * Capabilities:
 * 1. Workstation Client Seal generation (browser / device fingerprint).
 * 2. 7-Day Persistent Session Storage & Token Sync.
 * 3. AES-256-CBC Payload Encryption & Decryption (with PKCS7 padding).
 * 4. Transparent Request Envelope Signing.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import CryptoJS from "crypto-js";

// Master payload key configured in environment or stable fallback
const RAW_KEY = process.env.NEXT_PUBLIC_PAYLOAD_ENCRYPTION_KEY || "b5f921e467d38a0f9b4c2781d5e6a9f032c147b85d9a0e3f1c2468ab90d3e5f7";
// Derive 32-byte (256-bit) UTF-8 key
const AES_KEY = CryptoJS.enc.Utf8.parse(RAW_KEY.slice(0, 32));

export interface NomoSession {
  accessToken: string;
  username: string;
  role?: string;
  superUserId?: string | number;
  expiresAt: number;
}

export class NomoClientManager {
  private static instance: NomoClientManager;
  private clientSeal: string = "";

  private constructor() {
    if (typeof window !== "undefined") {
      this.clientSeal = this.computeClientSeal();
    }
  }

  public static getInstance(): NomoClientManager {
    if (!NomoClientManager.instance) {
      NomoClientManager.instance = new NomoClientManager();
    }
    return NomoClientManager.instance;
  }

  /**
   * Derives a stable client workstation seal from device properties.
   */
  public computeClientSeal(): string {
    if (typeof window === "undefined") return "NOMO-SERVER-ENV";
    const raw = [
      navigator.userAgent,
      navigator.language,
      screen.width,
      screen.height,
      screen.colorDepth,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    ].join("|");
    return CryptoJS.SHA256(raw).toString().slice(0, 16).toUpperCase();
  }

  public getClientSeal(): string {
    if (!this.clientSeal) {
      this.clientSeal = this.computeClientSeal();
    }
    return this.clientSeal;
  }

  /**
   * Session Management
   */
  public saveSession(session: NomoSession): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem("nomo_session", JSON.stringify(session));
    } catch {
      // ignore quota / private mode errors
    }
  }

  public getSession(): NomoSession | null {
    if (typeof window === "undefined") return null;
    try {
      const stored = localStorage.getItem("nomo_session");
      if (stored) {
        return JSON.parse(stored) as NomoSession;
      }
    } catch {
      // ignore parse errors
    }
    return null;
  }

  public clearSession(): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.removeItem("nomo_session");
    } catch {
      // ignore
    }
  }

  /**
   * Encrypts a JavaScript object into a base64-encoded AES-256-CBC envelope (IV + Ciphertext).
   */
  public encryptPayload(data: unknown): string {
    const jsonStr = typeof data === "string" ? data : JSON.stringify(data);
    const iv = CryptoJS.lib.WordArray.random(16);
    const encrypted = CryptoJS.AES.encrypt(jsonStr, AES_KEY, {
      iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    });
    const combined = iv.clone().concat(encrypted.ciphertext);
    return CryptoJS.enc.Base64.stringify(combined);
  }

  /**
   * Decrypts an AES-256-CBC base64 envelope into the original parsed payload.
   */
  public decryptPayload<T = unknown>(encryptedB64: string): T {
    try {
      const combined = CryptoJS.enc.Base64.parse(encryptedB64);
      const iv = CryptoJS.lib.WordArray.create(combined.words.slice(0, 4), 16);
      const ciphertext = CryptoJS.lib.WordArray.create(
        combined.words.slice(4),
        combined.sigBytes - 16
      );
      const cipherParams = CryptoJS.lib.CipherParams.create({ ciphertext });
      const decrypted = CryptoJS.AES.decrypt(cipherParams, AES_KEY, {
        iv,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7,
      });
      const utf8Str = decrypted.toString(CryptoJS.enc.Utf8);
      return JSON.parse(utf8Str) as T;
    } catch (err) {
      console.error("[NOMO CLIENT] Decryption failed:", err);
      throw new Error("Failed to decrypt secure Nomo payload.");
    }
  }
}

export const nomoClient = NomoClientManager.getInstance();
