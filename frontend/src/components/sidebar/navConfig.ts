/**
 * ─── Sidebar Nav Configuration ─────────────────────────────────────────────
 * Single source of truth for all navigation routes, icons, sections.
 * Edit this file to add/remove/reorder menu items.
 */

import {
  LayoutDashboard, ShoppingCart, ReceiptText,
  Package, Gavel, ClipboardList, MapPin, Cpu,
  ArrowLeftRight, Users, Box, Layers, BookOpen,
  Scroll, CreditCard, BarChart3, Settings2,
  ShieldCheck, UserCircle, Banknote, PieChart, FileText, Database,
} from 'lucide-react';
import type { ElementType } from 'react';

export interface NavItem {
  path: string;
  label: string;
  icon: ElementType;
  badge?: string;
  minRole?: string;
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
  minRole?: string;
}

// ── All Navigation Sections (Always Visible) ────────────────────────────────
export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'main',
    label: 'Main',
    items: [
      { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    id: 'main-services',
    label: 'Main Services',
    items: [
      { path: '/quotations', label: 'Quotations',      icon: ShoppingCart },
      { path: '/invoices',   label: 'Sales Invoices',  icon: ReceiptText  },
      { path: '/purchases',  label: 'Purchase Bills',  icon: Package      },
    ],
  },
  {
    id: 'operations',
    label: 'Operations & ERP',
    items: [
      { path: '/sales-orders',    label: 'Sales Orders',    icon: ClipboardList },
      { path: '/purchase-orders', label: 'Purchase Orders', icon: Package },
      { path: '/debit-notes',     label: 'Debit Notes (PR)',icon: Scroll },
      { path: '/credit-notes',    label: 'Credit Notes (SR)',icon: Scroll },
      { path: '/jobs',            label: 'Work Orders',     icon: ClipboardList },
      { path: '/projects',        label: 'Projects & P&L',  icon: Layers },
      { path: '/warehouses',      label: 'Warehouses',      icon: Box },
      { path: '/stock-entries',   label: 'Stock Movements', icon: ArrowLeftRight },
    ],
  },
  {
    id: 'crm',
    label: 'CRM & Pipeline',
    items: [
      { path: '/leads',         label: 'Leads',         icon: Users },
      { path: '/opportunities', label: 'Opportunities', icon: BarChart3 },
    ],
  },
  {
    id: 'hr',
    label: 'HR & Payroll',
    items: [
      { path: '/employees',  label: 'Employees', icon: Users, minRole: 'admin' },
      { path: '/attendance', label: 'Attendance', icon: MapPin },
      { path: '/payroll',    label: 'Payroll',    icon: Banknote },
    ],
  },
  {
    id: 'accounting',
    label: 'Accounting',
    items: [
      { path: '/payable',      label: 'Accounts Payable',    icon: CreditCard },
      { path: '/receivable',   label: 'Accounts Receivable', icon: Banknote },
      { path: '/ledgers',      label: 'Ledger Accounts',     icon: BookOpen },
      { path: '/group-ledger', label: 'Group Ledgers',       icon: Layers },
      { path: '/vouchers/journal', label: 'Journal Voucher', icon: Scroll },
    ],
  },
  {
    id: 'master',
    label: 'Master Data',
    items: [
      { path: '/accounts', label: 'Accounts', icon: Users  },
      { path: '/items',    label: 'Items',    icon: Box    },
      { path: '/assets',   label: 'Assets',   icon: Cpu    },
      { path: '/masters',  label: 'Masters',  icon: Layers },
    ],
  },
  {
    id: 'tenders',
    label: 'Tenders & Bids',
    items: [
      { path: '/tenders',        label: 'GeM Tenders',    icon: Gavel    },
      { path: '/document-maker', label: 'Document Maker', icon: FileText },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      { path: '/settings',   label: 'Settings',   icon: Settings2, minRole: 'admin' },
      { path: '/settings/templates', label: 'Smart Templates', icon: FileText, minRole: 'admin' },
      { path: '/audit-logs', label: 'Audit Logs', icon: ShieldCheck, minRole: 'admin' },
      { path: '/account',    label: 'My Account', icon: UserCircle  },
    ],
  },
];
