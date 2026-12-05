"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, UserCheck, Shield, Mail, Phone, Lock, Building } from 'lucide-react';
import toast from 'react-hot-toast';
import { DataPageHeader } from '@/components/DataPageHeader';
import { PageBtn } from '@/components/PageBtn';
import { getAuthToken } from '@/api/client';
import { RoleGuard } from '@/components/RoleGuard';

const getHeaders = () => ({
  'Authorization': `Bearer ${getAuthToken() || ''}`,
  'Content-Type': 'application/json',
});

const ROLES = [
  { id: 'account', label: 'Account / Operator', desc: 'Can create and view sales, invoices & inventory records' },
  { id: 'admin', label: 'Manager / Admin', desc: 'Can approve vouchers, edit ledgers, and manage operations' },
  { id: 'super_user', label: 'Super Admin', desc: 'Full administrative access and company configuration' },
];

export default function NewEmployeePage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    username: '',
    full_name: '',
    email: '',
    phone: '',
    role: 'account',
    department: 'Operations',
    password: 'default123',
  });

  const handleChange = (field: string, val: string) => {
    setForm(prev => ({ ...prev, [field]: val }));
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!form.username.trim()) {
      toast.error('Username is required');
      return;
    }

    setSaving(true);
    const tid = toast.loading('Registering employee account...');

    try {
      const res = await fetch('/api/employees', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(form)
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to create employee');
      }

      toast.success('Employee registered successfully!', { id: tid });
      router.push('/employees');
    } catch (err: any) {
      toast.error(err.message || 'Error creating employee', { id: tid });
    } finally {
      setSaving(false);
    }
  };

  return (
    <RoleGuard minRole="admin">
    <div className="max-w-4xl mx-auto pb-16 animate-fade-in">
      <DataPageHeader
        title="Register Employee"
        description="Add a new team member, assign their operational role and credentials."
        actions={
          <div className="flex items-center gap-2">
            <FormRatingBadge context="employee" />
            <PageBtn variant="ghost" icon={<ArrowLeft size={14} />} onClick={() => router.back()}>
              Cancel
            </PageBtn>
            <PageBtn variant="primary" icon={<Save size={14} />} onClick={handleSave} disabled={saving}>
              {saving ? 'Registering…' : 'Save Employee'}
            </PageBtn>
          </div>
        }
      />

      <form onSubmit={handleSave} className="space-y-6 mt-6">
        {/* Core Profile Card */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-border">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
              <UserCheck size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Personal & Account Details</h2>
              <p className="text-xs text-muted-foreground">Team directory profile and identity</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">
                Username / System ID *
              </label>
              <input
                type="text"
                required
                value={form.username}
                onChange={e => handleChange('username', e.target.value)}
                placeholder="e.g. rahul.sharma"
                className="w-full h-10 px-3 rounded-lg border border-input bg-transparent text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">
                Full Display Name
              </label>
              <input
                type="text"
                value={form.full_name}
                onChange={e => handleChange('full_name', e.target.value)}
                placeholder="e.g. Rahul Sharma"
                className="w-full h-10 px-3 rounded-lg border border-input bg-transparent text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
                <Mail size={12} /> Work Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={e => handleChange('email', e.target.value)}
                placeholder="e.g. rahul@company.com"
                className="w-full h-10 px-3 rounded-lg border border-input bg-transparent text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
                <Phone size={12} /> Contact Number
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={e => handleChange('phone', e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="w-full h-10 px-3 rounded-lg border border-input bg-transparent text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
                <Building size={12} /> Department
              </label>
              <select
                value={form.department}
                onChange={e => handleChange('department', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-input bg-card text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="Operations">Operations</option>
                <option value="Sales & Billing">Sales & Billing</option>
                <option value="Procurement">Procurement</option>
                <option value="Accounts & Finance">Accounts & Finance</option>
                <option value="Warehouse & Logistics">Warehouse & Logistics</option>
                <option value="Field Services">Field Services</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
                <Lock size={12} /> Temporary Password
              </label>
              <input
                type="text"
                value={form.password}
                onChange={e => handleChange('password', e.target.value)}
                placeholder="default123"
                className="w-full h-10 px-3 rounded-lg border border-input bg-transparent text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        </div>

        {/* Security Role Selector Card */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-border">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <Shield size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Access Permissions & Operational Role</h2>
              <p className="text-xs text-muted-foreground">Select privileges granted to this team member</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {ROLES.map(r => {
              const active = form.role === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleChange('role', r.id)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/30 text-indigo-950 dark:text-indigo-200 shadow-sm'
                      : 'border-border bg-muted/20 hover:bg-muted/50 text-foreground'
                  }`}
                >
                  <p className="text-sm font-bold mb-1">{r.label}</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">{r.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </div>
    </RoleGuard>
  );
}
