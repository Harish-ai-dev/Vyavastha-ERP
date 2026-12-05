"use client";
import { useState, useEffect } from 'react';
import { Search, ShieldAlert } from 'lucide-react';
import { FormRatingBadge } from '@/components/FormRatingBadge';
import { getAuthToken } from '@/api/client';
import { RoleGuard } from '@/components/RoleGuard';

const getHeaders = () => ({
  'Authorization': `Bearer ${getAuthToken() || ''}`,
  'Content-Type': 'application/json',
});

const getActionBadge = (action: string) => {
  switch (action) {
    case 'CREATE': return 'badge-success';
    case 'UPDATE': return 'badge-info';
    case 'DELETE': return 'badge-danger';
    case 'VIEW': return 'badge-draft';
    default: return 'badge-draft';
  }
};

export default function AuditLogsPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch('/api/v1/audit/', { headers: getHeaders(), credentials: 'include' })
      .then(res => res.ok ? res.json() : [])
      .then(resData => {
        if (Array.isArray(resData)) {
          resData.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
        }
        setData(resData);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filtered = data.filter(q =>
    (q.action || '').toLowerCase().includes(search.toLowerCase()) ||
    (q.resource_type || '').toLowerCase().includes(search.toLowerCase()) ||
    (q.user_id || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <RoleGuard minRole="admin">
    <div className="animate-fade-in" style={{ paddingBottom: 60 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Audit Logs</h1>
          <FormRatingBadge context="audit-log" className="hidden sm:inline-flex" />
          <p className="page-subtitle">System activity trail and security logs</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--color-border)' }}>
          <div style={{ position: 'relative', width: 300 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 10, color: 'var(--color-text-muted)' }} />
            <input
              type="text"
              placeholder="Search by action, resource or user..."
              style={{ width: '100%', padding: '8px 12px 8px 36px', background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', borderRadius: 8, color: 'var(--color-text)', fontSize: 14 }}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User ID</th>
                <th>Action</th>
                <th>Resource Type</th>
                <th>Resource ID</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(10).fill(0).map((_, i) => (
                  <tr key={i}>
                    <td><div className="skeleton" style={{ width: 120, height: 20 }} /></td>
                    <td><div className="skeleton" style={{ width: 80, height: 20 }} /></td>
                    <td><div className="skeleton" style={{ width: 70, height: 24, borderRadius: 99 }} /></td>
                    <td><div className="skeleton" style={{ width: 100, height: 20 }} /></td>
                    <td><div className="skeleton" style={{ width: 80, height: 20 }} /></td>
                    <td><div className="skeleton" style={{ width: 200, height: 20 }} /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--color-text-xmuted)' }}>
                    <ShieldAlert size={48} style={{ opacity: 0.2, margin: '0 auto 16px' }} />
                    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text-muted)' }}>No audit logs found</div>
                  </td>
                </tr>
              ) : (
                filtered.map((row, i) => (
                  <tr key={i}>
                    <td style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>{row.created_at ? new Date(row.created_at).toLocaleString('en-IN') : '—'}</td>
                    <td style={{ fontFamily: 'monospace', color: 'var(--color-text-muted)' }}>{(row.user_id || '').substring(0, 8)}</td>
                    <td><span className={`badge ${getActionBadge(row.action)}`}>{row.action}</span></td>
                    <td style={{ fontWeight: 500 }}>{row.resource_type}</td>
                    <td style={{ fontFamily: 'monospace', color: 'var(--color-text-muted)' }}>{(row.resource_id || '').substring(0, 8)}</td>
                    <td style={{ color: 'var(--color-text-muted)' }}>
                      <div style={{ maxWidth: 350, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.details || ''}>
                        {row.details || '—'}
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
