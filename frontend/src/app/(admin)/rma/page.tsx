"use client";
import { getAuthToken } from '@/api/client';

import { useEffect, useState } from 'react';
import { FormRatingBadge } from '@/components/FormRatingBadge';

interface RMARecord {
  id: string;
  item_name: string;
  serial_number: string;
  customer_name: string;
  status: string;
  created_at: string;
  notes: string;
}

const STATUS_BADGE: Record<string, string> = {
  TAKEN_FROM_SITE: 'badge badge-warning',
  IN_REPAIR: 'badge badge-info',
  REPAIRED: 'badge badge-success',
  RETURNED: 'badge badge-draft',
};

function truncate(text: string, maxLen: number): string {
  if (!text) return '—';
  return text.length > maxLen ? text.slice(0, maxLen) + '…' : text;
}

export default function RMAPage() {
  const [records, setRecords] = useState<RMARecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = (getAuthToken() || '');
    const headers = {
      'Authorization': `Bearer ${token}`,
      
    };

    fetch('/api/rma/', { headers })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        setRecords(Array.isArray(data) ? data : (data.items || data.results || []));
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const fmt = (dateStr: string) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div className="animate-fade-in" style={{ paddingBottom: 60 }}>
      <div className="page-header flex items-center justify-between">
        <div>
          <h1 className="page-title">RMA / Returns</h1>
          <p className="page-subtitle">Return merchandise authorisations and repair tracking</p>
        </div>
        <FormRatingBadge context="rma" />
      </div>

      {/* Info banner */}
      <div
        style={{
          background: '#eff6ff',
          border: '1px solid #bfdbfe',
          borderRadius: 8,
          padding: '0.875rem 1.25rem',
          marginBottom: '1.5rem',
          color: '#1e40af',
          fontSize: '0.9rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        ℹ️ RMA entries are created via the mobile app.
      </div>

      <div className="card">
        {loading ? (
          <div>
            {[...Array(5)].map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 40, marginBottom: 8 }} />
            ))}
          </div>
        ) : error ? (
          <p style={{ color: 'var(--color-danger, #ef4444)', padding: '1rem' }}>Error: {error}</p>
        ) : records.length === 0 ? (
          <p style={{ textAlign: 'center', padding: '2rem', color: '#6b7280' }}>No RMA records found.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Item</th>
                <th>Serial #</th>
                <th>Customer</th>
                <th>Status</th>
                <th>Date</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {records.map(r => (
                <tr key={r.id}>
                  <td>
                    <span style={{ fontFamily: 'monospace', fontSize: '0.85rem', color: '#6b7280' }}>
                      {r.id?.slice(0, 8).toUpperCase()}
                    </span>
                  </td>
                  <td>{r.item_name}</td>
                  <td>
                    <span style={{ fontFamily: 'monospace', fontWeight: 500 }}>{r.serial_number || '—'}</span>
                  </td>
                  <td>{r.customer_name}</td>
                  <td>
                    <span className={STATUS_BADGE[r.status] ?? 'badge'}>
                      {r.status?.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td>{fmt(r.created_at)}</td>
                  <td style={{ color: '#6b7280', fontSize: '0.875rem' }}>{truncate(r.notes, 40)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

