"use client";
import { useState, useEffect } from 'react';
import { LogOut, ShieldOff, Gauge } from 'lucide-react';
import toast from 'react-hot-toast';
import { FormRatingBadge } from '@/components/FormRatingBadge';
import { api, getAuthToken, setAuthSession } from '@/api/client';
import { useCurrentUser } from '@/hooks/useCurrentUser';

const getHeaders = () => ({
  'Authorization': `Bearer ${getAuthToken() || ''}`,
  'Content-Type': 'application/json',
});

export default function AccountPage() {
  const { username, fullName, email, roleLabel, role, logout } = useCurrentUser();
  const [profile, setProfile] = useState<any>(null);
  const [company, setCompany] = useState('');

  const [form, setForm] = useState({ new_password: '', confirm_password: '' });
  const [saving, setSaving] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [rateLimitInfo, setRateLimitInfo] = useState<any>(null);

  useEffect(() => {
    const tok = getAuthToken();
    if (!tok) return;

    fetch('/api/v1/me', { headers: getHeaders(), credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setProfile(data);
          const u = data.username || username;
          if (u && data.role) {
            setAuthSession(tok, u, data.role, undefined, 7);
          }
          if (data?.tenant?.legal_name) {
            setCompany(data.tenant.legal_name);
          }
        }
      })
      .catch(() => {});

    fetch('/api/v1/settings/', { headers: getHeaders(), credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const compName = data?.name || data?.legal_name || data?.company_name;
        if (compName) setCompany(compName);
      })
      .catch(() => {});

    api.getSessions()
      .then(res => {
        setSessions(Array.isArray(res?.sessions) ? res.sessions : []);
        setRateLimitInfo(res?.rate_limit || null);
      })
      .catch(() => {});
  }, [username]);

  const handleRevokeSession = async (sessionId: string, isCurrent?: boolean) => {
    try {
      await api.revokeSession(sessionId);
      toast.success('Session revoked');
      if (isCurrent) {
        logout('/login');
        return;
      }
      setSessions(prev => prev.filter(s => s.session_id !== sessionId));
    } catch (e: any) {
      toast.error(e.message || 'Failed to revoke session');
    }
  };

  const handleRevokeAll = async () => {
    try {
      await api.revokeAllSessions();
      toast.success('All active sessions revoked');
      logout('/login');
    } catch (e: any) {
      toast.error(e.message || 'Failed to revoke sessions');
    }
  };

  const handleUpdatePassword = async () => {
    if (!form.new_password || !form.confirm_password) {
      toast.error('Please fill both fields'); return;
    }
    if (form.new_password.length < 8) {
      toast.error('Password must be at least 8 characters'); return;
    }
    if (form.new_password !== form.confirm_password) {
      toast.error('Passwords do not match'); return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/v1/employees/me/password', {
        method: 'PATCH', headers: getHeaders(), body: JSON.stringify({ new_password: form.new_password })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.detail || err?.message || 'Failed to update password');
      }
      toast.success('Password updated successfully');
      setForm({ new_password: '', confirm_password: '' });
    } catch (e: any) {
      toast.error(e.message || 'Failed to update password');
    } finally {
      setSaving(false);
    }
  };

  const displayName = profile?.name || fullName || username || 'User';
  const displayEmail = profile?.email || email || '';
  const displayRole = roleLabel || profile?.role || role;

  return (
    <div className="animate-fade-in pb-[60px] max-w-[600px] mx-auto">
      <div className="page-header text-center mb-10">
        <div className="w-20 h-20 rounded-full bg-[var(--color-primary)] text-white flex items-center justify-center text-3xl font-bold mx-auto mb-4 shadow-[0_8px_16px_rgba(99,102,241,0.2)]">
          {(displayName || 'U')[0].toUpperCase()}
        </div>
        <h1 className="page-title text-2xl">{displayName}</h1>
        <FormRatingBadge context="account" className="hidden sm:inline-flex" />
        {displayEmail && <p className="page-subtitle mt-1">{displayEmail}</p>}
        <div className="mt-3">
          <span className="badge badge-draft">{displayRole}</span>
          {company && (
            <>
              <span className="mx-2.5 text-[var(--color-text-xmuted)]">•</span>
              <span className="text-[var(--color-text-muted)] text-[13px] font-medium">{company}</span>
            </>
          )}
        </div>
      </div>

      <div className="card mb-6">
        <h3 className="text-base font-bold mb-5">Change Password</h3>
        <div className="flex flex-col gap-4">
          <div className="form-group">
            <label className="form-label">New Password</label>
            <input type="password" className="input-field" value={form.new_password} onChange={e => setForm({...form, new_password: e.target.value})} />
          </div>
          <div className="form-group">
            <label className="form-label">Confirm New Password</label>
            <input type="password" className="input-field" value={form.confirm_password} onChange={e => setForm({...form, confirm_password: e.target.value})} />
          </div>
          <div className="flex justify-end mt-2">
            <button className="btn btn-primary" onClick={handleUpdatePassword} disabled={saving}>
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </div>
      </div>

      <div className="card mb-6 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold m-0">Active Sessions &amp; Rate Limit</h3>
            {rateLimitInfo && (
              <p className="text-xs text-[var(--color-text-muted)] mt-1 mb-0 flex items-center gap-1.5">
                <Gauge size={13} />
                Quota: {rateLimitInfo.remaining ?? '—'} / {rateLimitInfo.limit_rpm ?? 300} RPM remaining
              </p>
            )}
          </div>
          <button className="btn btn-secondary text-xs text-rose-400" onClick={handleRevokeAll}>
            <ShieldOff size={14} /> Revoke All
          </button>
        </div>
        {sessions.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)] m-0">No active tracked sessions found.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.session_id} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold">
                    {s.username} <span className="text-[var(--color-text-muted)]">({s.role})</span>
                    {s.is_current && <span className="ml-2 text-emerald-400 font-bold">CURRENT</span>}
                  </div>
                  <div className="text-[var(--color-text-muted)] truncate">
                    IP: {s.ip || 'unknown'} • Last active: {s.last_seen ? new Date(s.last_seen).toLocaleString() : 'now'}
                  </div>
                </div>
                <button
                  className="btn btn-secondary text-xs text-rose-400 shrink-0"
                  onClick={() => handleRevokeSession(s.session_id, s.is_current)}
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card p-5 flex justify-between items-center">
        <div>
          <h3 className="text-[15px] font-bold m-0">Sign Out</h3>
          <p className="text-[var(--color-text-muted)] text-[13px] mt-1 mb-0 mx-0">Sign out of your account on this device</p>
        </div>
        <button
          className="btn btn-secondary text-rose-400 border-[var(--color-border)]"
          onClick={() => logout('/login')}
        >
          <LogOut size={16} /> Sign Out
        </button>
      </div>
    </div>
  );
}
