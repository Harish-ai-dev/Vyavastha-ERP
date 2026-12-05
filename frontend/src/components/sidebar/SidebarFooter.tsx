"use client";

import { PanelLeftClose, PanelRightClose, Settings, User } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCurrentUser } from '@/hooks/useCurrentUser';

interface SidebarFooterProps {
  collapsed: boolean;
  setCollapsed?: (v: boolean) => void;
  onToggleCollapse?: () => void;
}

export function SidebarFooter({ collapsed, setCollapsed, onToggleCollapse }: SidebarFooterProps) {
  const { fullName, username, roleLabel, atLeast } = useCurrentUser();
  const router = useRouter();
  const displayName = fullName || username || 'User';

  return (
    <div className={`mt-auto border-t border-border flex flex-col ${collapsed ? 'items-center py-4 gap-4' : 'p-4'}`}>
      
      {/* User Info */}
      {!collapsed && (
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
            <User size={16} className="text-muted-foreground" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[13px] font-medium text-foreground truncate">
              {displayName}
            </span>
            <span className="text-[11px] text-muted-foreground truncate">
              {roleLabel}
            </span>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className={`flex ${collapsed ? 'flex-col gap-3' : 'items-center justify-between'}`}>
        {atLeast('admin') ? (
          <button
            onClick={() => router.push('/settings')}
            className="w-11 h-11 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            title="Settings"
            aria-label="Open settings"
          >
            <Settings size={18} />
          </button>
        ) : (
          <div className="w-11 h-11" aria-hidden="true" />
        )}
        
        <button
          type="button"
          onClick={() => (onToggleCollapse ? onToggleCollapse() : setCollapsed?.(!collapsed))}
          className="w-11 h-11 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelRightClose size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
        </button>
      </div>

    </div>
  );
}
