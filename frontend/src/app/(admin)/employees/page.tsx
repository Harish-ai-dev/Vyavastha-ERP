"use client";
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search, Users, Power, Key, ShieldOff, Gauge } from 'lucide-react';
import toast from 'react-hot-toast';
import { DataPageHeader } from '@/components/DataPageHeader';
import { PageBtn } from '@/components/PageBtn';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { FormRatingBadge } from '@/components/FormRatingBadge';
import { getAuthToken } from '@/api/client';
import { RoleGuard } from '@/components/RoleGuard';

const getHeaders = () => ({
  'Authorization': `Bearer ${getAuthToken() || ''}`,
  'Content-Type': 'application/json',
});

export default function EmployeesPage() {
  const router = useRouter();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadData = () => {
    setLoading(true);
    fetch('/api/v1/employees/', { headers: getHeaders() })
      .then(res => res.ok ? res.json() : [])
      .then(resData => { setData(resData); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleStatus = async (id: string, current: boolean) => {
    try {
      const res = await fetch(`/api/v1/employees/${id}/status`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ is_active: !current })
      });
      if (!res.ok) throw new Error('Failed to update status');
      toast.success('Employee status updated');
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const resetPassword = async (id: string) => {
    if (!window.confirm("Generate a new random one-time password and revoke existing sessions for this user?")) return;
    try {
      const res = await fetch(`/api/v1/employees/${id}/reset-password`, {
        method: 'POST', headers: getHeaders()
      });
      if (!res.ok) throw new Error('Failed to reset password');
      const json = await res.json();
      window.prompt('Temporary one-time password generated (sessions revoked):', json.temporary_password || '');
      toast.success('Temporary password generated & sessions revoked');
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const updateRole = async (id: string, role: string) => {
    try {
      const res = await fetch(`/api/v1/employees/${id}/role`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.detail || 'Failed to update role');
      }
      toast.success(`Role updated to ${role}; active session revoked`);
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const updateRateLimit = async (id: string, currentRpm?: number) => {
    // ponytail: native prompt() for per-user RPM cap over dedicated modal component; add modal if complex quotas added.
    const raw = window.prompt(
      'Set requests/minute (RPM) cap for this user (10–6000, or 0 to reset to 300):',
      String(currentRpm ?? 300)
    );
    if (raw === null) return;
    const rpm = Number(raw);
    if (Number.isNaN(rpm) || rpm < 0) {
      toast.error('Enter a valid positive integer or 0 to reset');
      return;
    }
    try {
      const res = await fetch(`/api/v1/employees/${id}/rate-limit`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ rpm: rpm === 0 ? null : rpm }),
      });
      if (!res.ok) throw new Error('Failed to update rate limit');
      toast.success(rpm === 0 ? 'Rate limit reset to default (300 RPM)' : `Rate limit set to ${rpm} RPM`);
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const revokeSession = async (id: string) => {
    try {
      const res = await fetch(`/api/v1/employees/${id}/revoke-session`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error('Failed to revoke session');
      toast.success('User session revoked');
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const filtered = data.filter(q =>
    (q.full_name || '').toLowerCase().includes(search.toLowerCase()) ||
    (q.email || '').toLowerCase().includes(search.toLowerCase()) ||
    (q.emp_id || '').toLowerCase().includes(search.toLowerCase()) ||
    (q.role || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <RoleGuard minRole="admin">
    <div className="animate-fade-in pb-16">
      <DataPageHeader
        title="Employees"
        count={data.length}
        description="Team management and directory"
        actions={
          <>
            <FormRatingBadge context="employee" className="hidden sm:inline-flex" />
            <PageBtn variant="primary" icon={<Plus size={15} />} onClick={() => router.push('/employees/new')}>
              Register Employee
            </PageBtn>
          </>
        }
      />

      <div className="card overflow-hidden p-0">
        {/* Search bar */}
        <div className="flex items-center gap-3 px-6 py-3 border-b border-border">
          <div className="relative w-72">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Search employees..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-muted border border-border rounded-md text-foreground placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Emp ID</th>
                <th>Full Name</th>
                <th>Username</th>
                <th>Role Access</th>
                <th>Status</th>
                <th>Session</th>
                <th>Rate Limit</th>
                <th className="w-36">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i}>
                    <td><div className="skeleton h-5 w-20" /></td>
                    <td><div className="skeleton h-5 w-36" /></td>
                    <td><div className="skeleton h-5 w-48" /></td>
                    <td><div className="skeleton h-5 w-20 rounded-full" /></td>
                    <td><div className="skeleton h-5 w-16 rounded-full" /></td>
                    <td><div className="skeleton h-5 w-16" /></td>
                    <td><div className="skeleton h-5 w-20" /></td>
                    <td><div className="skeleton h-5 w-14" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={<Users size={40} />}
                      title="No employees found"
                      description="Try adjusting your search."
                    />
                  </td>
                </tr>
              ) : (
                filtered.map(row => (
                  <tr key={row.id}>
                    <td className="font-mono font-semibold text-primary">{row.emp_id}</td>
                    <td className="font-medium">{row.full_name}</td>
                    <td className="text-muted-foreground">{row.email || row.username}</td>
                    <td>
                      {String(row.role).toLowerCase() === 'super_user' ? (
                        <StatusBadge status="SUPER USER" variant="neutral" />
                      ) : (
                        <select
                          aria-label={`Role for ${row.username || row.full_name}`}
                          className="input-field py-1 px-2 text-xs w-28"
                          value={String(row.role || 'account').toLowerCase()}
                          onChange={(e) => updateRole(row.id, e.target.value)}
                        >
                          <option value="admin">Admin</option>
                          <option value="account">Account</option>
                        </select>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={row.is_active ? 'Active' : 'Inactive'} />
                    </td>
                    <td>
                      <span className={`text-[11px] font-bold uppercase ${row.has_active_session ? 'text-emerald-400' : 'text-muted-foreground'}`}>
                        {row.has_active_session ? 'ACTIVE' : 'NONE'}
                      </span>
                    </td>
                    <td className="font-mono text-xs tabular-nums">
                      {row.rate_limit?.limit_rpm ?? 300} RPM
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <PageBtn variant="icon" size="sm" onClick={() => updateRateLimit(row.id, row.rate_limit?.limit_rpm)} title="Set Per-User Rate Limit">
                          <Gauge size={14} />
                        </PageBtn>
                        <PageBtn variant="icon" size="sm" onClick={() => revokeSession(row.id)} title="Revoke Active Session">
                          <ShieldOff size={14} />
                        </PageBtn>
                        <PageBtn variant="icon" size="sm" onClick={() => resetPassword(row.id)} title="Generate One-Time Password">
                          <Key size={14} />
                        </PageBtn>
                        <PageBtn
                          variant="icon"
                          size="sm"
                          onClick={() => toggleStatus(row.id, row.is_active)}
                          title={row.is_active ? 'Deactivate' : 'Activate'}
                          className={row.is_active ? 'text-red-400 hover:text-red-400' : 'text-emerald-400 hover:text-emerald-400'}
                        >
                          <Power size={14} />
                        </PageBtn>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    </RoleGuard>
  );
}
