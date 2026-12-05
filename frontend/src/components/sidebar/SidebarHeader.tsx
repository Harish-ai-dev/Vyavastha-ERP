"use client";

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { BrandMark, BrandLogo } from '../brand/BrandLogo';

export function SidebarLogo({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={`flex items-center h-14 ${collapsed ? 'justify-center' : 'px-5 border-b border-border'}`}>
      {collapsed ? (
        <BrandMark size={32} />
      ) : (
        <BrandLogo size={32} showSubtitle={false} />
      )}
    </div>
  );
}

export function SidebarCta({ collapsed }: { collapsed: boolean }) {
  const router = useRouter();

  if (collapsed) {
    return (
      <div className="flex justify-center py-3">
        <button
          type="button"
          onClick={() => router.push('/invoices/new')}
          className="flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs active:scale-95"
          title="New Sale"
          aria-label="New Sale"
        >
          <Plus size={20} strokeWidth={2.5} />
        </button>
      </div>
    );
  }

  return (
    <div className="px-4 py-3">
      <button
        type="button"
        onClick={() => router.push('/invoices/new')}
        className="flex w-full items-center justify-center gap-2 min-h-[44px] rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold transition-colors shadow-xs active:scale-98"
      >
        <Plus size={16} strokeWidth={2.5} />
        New Sale
      </button>
    </div>
  );
}
