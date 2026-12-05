"use client";
import { useRouter } from 'next/navigation';
import { Users, Package, Settings2, BookOpen, ShieldCheck, Briefcase } from 'lucide-react';
import { FormRatingBadge } from '@/components/FormRatingBadge';

export default function MastersDashboardPage() {
  const router = useRouter();

  const hubs = [
    { id: 'accounts', title: 'Master Accounts', icon: Users, desc: 'Debtors, creditors & parties', path: '/accounts', color: 'var(--indigo-500)' },
    { id: 'items', title: 'Items & Inventory', icon: Package, desc: 'Product and service catalog', path: '/items', color: 'var(--emerald-500)' },
    { id: 'accounting', title: 'Chart of Accounts', icon: BookOpen, desc: 'Ledger accounts and groups', path: '/accounting', color: 'var(--blue-500)' },
    { id: 'employees', title: 'Employees', icon: Briefcase, desc: 'Team management & payroll', path: '/employees', color: 'var(--amber-500)' },
    { id: 'settings', title: 'System Settings', icon: Settings2, desc: 'Company profile and preferences', path: '/settings', color: 'var(--rose-500)' },
    { id: 'audit', title: 'Audit Logs', icon: ShieldCheck, desc: 'System activity trail', path: '/audit-logs', color: 'var(--slate-400)' },
  ];

  return (
    <div className="animate-fade-in" style={{ paddingBottom: 60 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Masters & Configuration</h1>
          <FormRatingBadge context="account" className="hidden sm:inline-flex" />
          <p className="page-subtitle">Manage all master data and system preferences</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
        {hubs.map(hub => {
          const Icon = hub.icon;
          return (
            <div key={hub.id} className="card hoverable" style={{ padding: 24, cursor: 'pointer', display: 'flex', gap: 16, alignItems: 'center' }} onClick={() => router.push(hub.path)}>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: `${hub.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon size={28} color={hub.color} />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 4px 0', color: 'var(--color-text)' }}>{hub.title}</h3>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>{hub.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
