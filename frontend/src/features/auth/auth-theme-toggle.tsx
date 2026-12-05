"use client";

import { useSyncExternalStore, useEffect } from "react";
import { Sun, Moon } from "lucide-react";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getSnapshot() {
  if (typeof window === "undefined") return "dark";
  return localStorage.getItem("theme") || (document.documentElement.classList.contains("dark") ? "dark" : "light");
}

function getServerSnapshot() {
  return "dark";
}

function applyThemeWithoutSmear(next: "light" | "dark") {
  const root = document.documentElement;
  const style = document.createElement("style");
  style.appendChild(document.createTextNode("*, *::before, *::after { transition: none !important; }"));
  document.head.appendChild(style);

  if (next === "dark") {
    root.setAttribute("data-theme", "dark");
    root.classList.add("dark");
    root.classList.remove("light");
  } else {
    root.setAttribute("data-theme", "light");
    root.classList.remove("dark");
    root.classList.add("light");
  }

  // Force style flush so transitions remain suppressed during the repaint
  void window.getComputedStyle(root).color;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      style.remove();
    });
  });
}

export function AuthThemeToggle({ className = "" }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isDark = theme !== "light";

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
      document.documentElement.setAttribute("data-theme", "light");
    }
  }, [isDark]);

  const toggleTheme = () => {
    const next = isDark ? "light" : "dark";
    localStorage.setItem("theme", next);
    applyThemeWithoutSmear(next);
    window.dispatchEvent(new Event("storage"));
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-border bg-card/90 px-3 sm:px-3.5 text-xs font-medium text-foreground shadow-xs backdrop-blur-md transition-[background-color,border-color,transform] duration-150 hover:bg-secondary hover:border-primary/40 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer whitespace-nowrap shrink-0 ${className}`}
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
    >
      {isDark ? (
        <>
          <Sun className="size-4 text-warning shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Light mode</span>
        </>
      ) : (
        <>
          <Moon className="size-4 text-primary shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Dark mode</span>
        </>
      )}
    </button>
  );
}
