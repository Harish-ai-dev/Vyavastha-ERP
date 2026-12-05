"use client";

import { useEffect } from "react";

export function SecurityWrapper() {
  useEffect(() => {
    // B16 FIX: Do not block DevTools if explicitly running in development mode
    if (process.env.NODE_ENV === "development") return;
    // Disable right click
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    // Disable common devtools keyboard shortcuts
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent F12
      if (e.key === "F12") {
        e.preventDefault();
      }
      
      // Prevent Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U
      if (e.ctrlKey && e.shiftKey && (e.key === "I" || e.key === "i" || e.key === "J" || e.key === "j" || e.key === "C" || e.key === "c")) {
        e.preventDefault();
      }
      
      // Prevent Ctrl+U (View Source)
      if (e.ctrlKey && (e.key === "U" || e.key === "u")) {
        e.preventDefault();
      }
      
      // Prevent Mac equivalents
      if (e.metaKey && e.altKey && (e.key === "I" || e.key === "i" || e.key === "J" || e.key === "j" || e.key === "U" || e.key === "u")) {
        e.preventDefault();
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("keydown", handleKeyDown);

    // Globally disable autocomplete for sensitive fields (B17 FIX)
    const disableAutocomplete = () => {
      document.querySelectorAll('input[type="password"]').forEach(el => {
        el.setAttribute('autocomplete', 'new-password');
      });
    };
    
    disableAutocomplete(); // Run once

    // P3 FIX: Removed MutationObserver for performance since React will re-render password fields.

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return null;
}
