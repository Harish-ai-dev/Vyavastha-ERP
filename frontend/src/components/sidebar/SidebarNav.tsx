"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { NavItem, NavSection } from './navConfig';
import { useCurrentUser } from '@/hooks/useCurrentUser';

interface NavLinkProps {
  item: NavItem;
  collapsed: boolean;
}

export function SidebarNavLink({ item, collapsed }: NavLinkProps) {
  const pathname = usePathname();
  const Icon = item.icon;
  const active =
    pathname === item.path ||
    (item.path.length > 1 && pathname?.startsWith(item.path + '/'));

  return (
    <Link
      href={item.path}
      prefetch={false}
      aria-label={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={`
        relative flex items-center shrink-0
        transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70
        ${collapsed ? "justify-center w-11 h-11 mx-auto rounded-lg" : "w-full min-h-[44px] px-3.5 my-0.5 rounded-lg gap-3"}
        ${active 
          ? "bg-primary/10 text-foreground font-semibold shadow-xs" 
          : "text-muted-foreground hover:bg-secondary/40 hover:text-foreground font-medium"
        }
      `}
      title={collapsed ? item.label : undefined}
    >
      {/* Apple HIG Active Indicator: Electric Blue accent edge */}
      {active && <div aria-hidden="true" className="absolute left-0 top-2 bottom-2 w-0.5 bg-primary rounded-r-full" />}
      
      <Icon
        size={collapsed ? 20 : 17}
        strokeWidth={1.75}
        aria-hidden="true"
        className={active ? "text-primary" : "text-muted-foreground shrink-0"}
      />
      
      {!collapsed && (
        <span className="truncate text-xs leading-tight">
          {item.label}
        </span>
      )}
    </Link>
  );
}

interface NavSectionProps {
  section: NavSection;
  collapsed: boolean;
}

export function SidebarSection({ section, collapsed }: NavSectionProps) {
  const { atLeast } = useCurrentUser();

  if (section.minRole && !atLeast(section.minRole)) return null;
  const visibleItems = section.items.filter((item) => !item.minRole || atLeast(item.minRole));
  if (visibleItems.length === 0) return null;

  return (
    <div className={`mb-5 flex flex-col ${collapsed ? 'items-center' : 'px-3'}`}>
      {!collapsed && (
        <div className="px-3.5 mb-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 select-none">
            {section.label}
          </span>
        </div>
      )}
      <div className="flex flex-col w-full">
        {visibleItems.map((item) => (
          <SidebarNavLink key={item.path} item={item} collapsed={collapsed} />
        ))}
      </div>
    </div>
  );
}

