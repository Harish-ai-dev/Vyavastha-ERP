/**
 * Statutory GSTIN Modulo 36 Checksum Validator (TypeScript)
 * Part of Vyavastha Enterprise ERP / Nomo Client.
 *
 * Enforces official GSTN (Goods and Services Tax Network) checksum algorithm:
 * - 15 characters: State Code (2) + PAN (10) + Entity (1) + 'Z' (1) + Checksum Digit (1).
 * - Modulo 36 calculation prevents typographical errors on customer & supplier onboarding.
 */

export interface GstinValidationResult {
  isValid: boolean;
  gstin: string;
  expectedCheckDigit?: string;
  actualCheckDigit?: string;
  stateCode?: string;
  pan?: string;
  entityNumber?: string;
  message: string;
}

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const MOD = 36;

export class GstinValidator {
  /**
   * Calculates the expected 15th character from the first 14 characters using Modulo 36.
   */
  public static calculateCheckDigit(gstin14: string): string {
    const clean = gstin14.trim().toUpperCase();
    if (clean.length < 14) {
      throw new Error(`Requires at least 14 characters to calculate checksum. Got ${clean.length}.`);
    }

    let total = 0;
    for (let i = 0; i < 14; i++) {
      const char = clean[i];
      const val = CHARS.indexOf(char);
      if (val === -1) {
        throw new Error(`Invalid alphanumeric character '${char}' in GSTIN.`);
      }

      // Factor alternates between 1 and 2
      const factor = (i % 2 === 1) ? 2 : 1;
      const product = val * factor;
      const quotient = Math.floor(product / MOD);
      const remainder = product % MOD;
      total += quotient + remainder;
    }

    const remainder = total % MOD;
    const checkIdx = (MOD - remainder) % MOD;
    return CHARS[checkIdx];
  }

  /**
   * Verifies the 15-character GSTIN string against statutory GSTN checksum.
   */
  public static verify(gstin: string): GstinValidationResult {
    const clean = (gstin || "").trim().toUpperCase();

    if (clean.length !== 15) {
      return {
        isValid: false,
        gstin: clean,
        message: `GSTIN must be exactly 15 characters. Current length: ${clean.length}.`,
      };
    }

    // Pattern check: 2 digits + 5 letters + 4 digits + 1 letter + 1 char + 'Z' + 1 char
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    if (!gstinRegex.test(clean)) {
      return {
        isValid: false,
        gstin: clean,
        message: "GSTIN format invalid. Must match statutory format: 22AAAAA0000A1Z5.",
      };
    }

    try {
      const expectedCheck = this.calculateCheckDigit(clean.slice(0, 14));
      const actualCheck = clean[14];

      if (expectedCheck !== actualCheck) {
        return {
          isValid: false,
          gstin: clean,
          expectedCheckDigit: expectedCheck,
          actualCheckDigit: actualCheck,
          stateCode: clean.slice(0, 2),
          pan: clean.slice(2, 12),
          entityNumber: clean[12],
          message: `GSTIN checksum mismatch: Expected '${expectedCheck}', got '${actualCheck}'.`,
        };
      }

      return {
        isValid: true,
        gstin: clean,
        expectedCheckDigit: expectedCheck,
        actualCheckDigit: actualCheck,
        stateCode: clean.slice(0, 2),
        pan: clean.slice(2, 12),
        entityNumber: clean[12],
        message: "Valid GSTN Modulo 36 checksum.",
      };
    } catch (err: any) {
      return {
        isValid: false,
        gstin: clean,
        message: err.message || "Failed to calculate GSTIN checksum.",
      };
    }
  }

  /**
   * Formats a GSTIN with standard grouping for UI presentation:
   * e.g. "27 AAAAA 0000 A 1 Z 5"
   */
  public static formatDisplay(gstin: string): string {
    const clean = (gstin || "").trim().toUpperCase();
    if (clean.length !== 15) return clean;
    return `${clean.slice(0, 2)} ${clean.slice(2, 7)} ${clean.slice(7, 11)} ${clean.slice(11, 12)} ${clean.slice(12, 13)} ${clean.slice(13, 14)} ${clean.slice(14, 15)}`;
  }
}
