"use client";
/**
 * ─── Sidebar — Main Orchestrator ───────────────────────────────────────────
 *
 * Composed of:
 *   SidebarLogo    — brand logo + ERP badge
 *   SidebarCta     — "New Invoice" quick-action button
 *   SidebarSection — section label + nav links (used for primary nav)
 *   SidebarFooter  — user row + collapse toggle
 *
 * State:
 *   collapsed  — icon-only rail mode (persisted to localStorage)
 *   mobileOpen — slide-over drawer on small screens
 */

import { useState, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';

import { SidebarLogo, SidebarCta } from './SidebarHeader';
import { SidebarSection }          from './SidebarNav';
import { SidebarFooter }           from './SidebarFooter';
import { NAV_SECTIONS }            from './navConfig';

// ── LocalStorage helpers ─────────────────────────────────────────────────────
function readLS(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : (v === 'true');
  } catch { return fallback; }
}
function saveLS(key: string, val: boolean) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(key, String(val)); } catch {}
}

// ── Sidebar Width constants ──────────────────────────────────────────────────
const EXPANDED_W = 264;
const COLLAPSED_W = 68;

// ── Component ────────────────────────────────────────────────────────────────
export function Sidebar() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const col = readLS('sb_col', false);
    setCollapsed(col);
    setMounted(true);
  }, []);

  // Close mobile sidebar on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Close mobile drawer on Escape key press
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  // Prevent background scroll when mobile drawer is open
  useEffect(() => {
    if (mobileOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [mobileOpen]);

  const toggleCollapse = useCallback(() => {
    setCollapsed(p => { const n = !p; saveLS('sb_col', n); return n; });
  }, []);

  // Listen to menu toggle event from Topbar (handles mobile drawer & desktop rail)
  useEffect(() => {
    const handleToggle = () => {
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobileOpen(prev => !prev);
      } else {
        toggleCollapse();
      }
    };
    const handleClose = () => setMobileOpen(false);
    window.addEventListener('toggle-mobile-sidebar', handleToggle);
    window.addEventListener('toggle-sidebar', handleToggle);
    window.addEventListener('close-mobile-sidebar', handleClose);
    return () => {
      window.removeEventListener('toggle-mobile-sidebar', handleToggle);
      window.removeEventListener('toggle-sidebar', handleToggle);
      window.removeEventListener('close-mobile-sidebar', handleClose);
    };
  }, [toggleCollapse]);

  const w = collapsed ? COLLAPSED_W : EXPANDED_W;

  // Skeleton
  if (!mounted) {
    return (
      <aside
        aria-label="Main navigation"
        className="hidden lg:flex flex-col shrink-0 h-screen bg-card border-r border-border"
        style={{ width: EXPANDED_W }}
      />
    );
  }

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          role="button"
          tabIndex={-1}
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden animate-in fade-in-0 duration-200"
          aria-label="Close navigation overlay"
        />
      )}

      {/* Main Sidebar Element */}
      <aside
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen ? true : undefined}
        aria-label={mobileOpen ? "Navigation drawer" : "Main navigation"}
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 flex flex-col h-screen bg-card border-r border-border shadow-md transition-all duration-300 ease-in-out shrink-0 overflow-hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        style={{
          width: mobileOpen ? EXPANDED_W : w,
          minWidth: mobileOpen ? EXPANDED_W : w,
        }}
      >
        {/* Mobile Close Button Header */}
        <div className="lg:hidden flex items-center justify-between px-3 py-2 border-b border-border bg-muted/20">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Navigation</span>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="w-10 h-10 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
            aria-label="Close navigation drawer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* 1 ── Logo */}
        <SidebarLogo collapsed={mobileOpen ? false : collapsed} />

        {/* 2 ── CTA */}
        <SidebarCta collapsed={mobileOpen ? false : collapsed} />

        {/* 3 ── Scrollable Nav */}
        <nav
          aria-label="Sidebar navigation"
          className="flex-1 overflow-y-auto overflow-x-hidden py-1 flex flex-col no-scrollbar"
        >
          {NAV_SECTIONS.map(section => (
            <SidebarSection 
              key={section.id} 
              section={section} 
              collapsed={mobileOpen ? false : collapsed} 
            />
          ))}
        </nav>

        {/* 4 ── Footer */}
        <SidebarFooter 
          collapsed={mobileOpen ? false : collapsed} 
          onToggleCollapse={toggleCollapse} 
        />
      </aside>
    </>
  );
}
