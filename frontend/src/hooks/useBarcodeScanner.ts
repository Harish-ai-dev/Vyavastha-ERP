"use client";

import { useEffect, useRef, useCallback } from "react";
import toast from "react-hot-toast";
import { api } from "@/api/client";

export interface UseBarcodeScannerOptions {
  /**
   * Callback fired whenever a barcode scan sequence is completed.
   */
  onScan: (scannedCode: string, itemData?: any) => void;

  /**
   * Minimum length for a valid barcode string. Default is 3.
   */
  minLength?: number;

  /**
   * Maximum interval in milliseconds between keystrokes to be considered scanner input.
   * Optical scanner guns typically emit keystrokes within 5ms to 35ms.
   * Default is 50ms.
   */
  maxIntervalMs?: number;

  /**
   * If true, automatically queries the backend Nomo server endpoint
   * `POST /api/v1/inventory/items/scan` and passes the resolved item data to `onScan`.
   */
  autoResolveBackend?: boolean;

  /**
   * Whether the scanner listener is currently active. Default is true.
   */
  enabled?: boolean;
}

/**
 * React hook to listen for hardware USB/Bluetooth optical keyboard-wedge barcode scanner guns.
 */
export function useBarcodeScanner({
  onScan,
  minLength = 3,
  maxIntervalMs = 50,
  autoResolveBackend = false,
  enabled = true,
}: UseBarcodeScannerOptions) {
  const bufferRef = useRef<string>("");
  const lastKeyTimeRef = useRef<number>(0);
  const onScanRef = useRef(onScan);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const handleBarcodeScanned = useCallback(
    async (code: string) => {
      const trimmed = code.trim();
      if (!trimmed || trimmed.length < minLength) return;

      if (!autoResolveBackend) {
        onScanRef.current(trimmed);
        return;
      }

      try {
        const result = await api.scanItemBarcode(trimmed);
        if (result && result.item) {
          toast.success(`Scanned: ${result.item.item_id || result.item.sku} - ${result.item.name || result.item.item_name}`);
          onScanRef.current(trimmed, result.item);
        } else {
          toast.error(`Item not found for barcode: ${trimmed}`);
          onScanRef.current(trimmed, null);
        }
      } catch (err: any) {
        toast.error(err.message || `Scanner lookup failed for ${trimmed}`);
        onScanRef.current(trimmed, null);
      }
    },
    [minLength, autoResolveBackend]
  );

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore if user is holding ctrl/alt/meta combinations
      if (event.ctrlKey || event.altKey || event.metaKey) return;

      const currentTime = Date.now();
      const elapsed = currentTime - lastKeyTimeRef.current;
      lastKeyTimeRef.current = currentTime;

      // Enter key indicates end of barcode transmission from scanner gun
      if (event.key === "Enter") {
        if (bufferRef.current.length >= minLength) {
          // Prevent form submit if barcode gun triggers enter
          event.preventDefault();
          const capturedCode = bufferRef.current;
          bufferRef.current = "";
          handleBarcodeScanned(capturedCode);
        } else {
          bufferRef.current = "";
        }
        return;
      }

      // If time between keystrokes exceeds threshold, reset buffer (it's manual human typing)
      if (elapsed > maxIntervalMs && bufferRef.current.length > 0) {
        bufferRef.current = "";
      }

      // Only capture single printable characters
      if (event.key.length === 1) {
        bufferRef.current += event.key;
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [enabled, minLength, maxIntervalMs, handleBarcodeScanned]);

  return {
    triggerScanManual: handleBarcodeScanned,
  };
}
