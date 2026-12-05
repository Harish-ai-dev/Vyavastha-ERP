"use client";
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, FileText, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { DataPageHeader } from '@/components/DataPageHeader';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { PageBtn } from '@/components/PageBtn';
import { Modal } from '@/components/Modal';
import { FormSection, FormField, inputClass, selectClass } from '@/components/FormSection';
import { api, getAuthToken } from '@/api/client';
import { FormRatingBadge } from '@/components/FormRatingBadge';

const getHeaders = () => ({
  'Authorization': `Bearer ${(getAuthToken() || '')}`,
  'Content-Type': 'application/json',
});

export default function ChequesPage() {
  const router = useRouter();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const [form, setForm] = useState({
    cheque_number: '', party_name: '', bank_name: '', amount: 0, cheque_date: '', cheque_type: 'RECEIVED', status: 'PENDING'
  });

  const loadData = () => {
    setLoading(true);
    api.get('/cheques')
      .then(resData => { setData(Array.isArray(resData) ? resData : []); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const handleSave = async () => {
    if (!form.cheque_number || !form.party_name || !form.amount) {
      toast.error('Please fill all required fields'); return;
    }
    setSaving(true);
    try {
      await api.request('/cheques', { method: 'POST', body: JSON.stringify(form) });
      toast.success('Cheque recorded successfully');
      setShowForm(false);
      setForm({ cheque_number: '', party_name: '', bank_name: '', amount: 0, cheque_date: '', cheque_type: 'RECEIVED', status: 'PENDING' });
      loadData();
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  const filtered = data.filter(q =>
    (q.cheque_number || '').toLowerCase().includes(search.toLowerCase()) ||
    (q.party_name || '').toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      key: 'cheque_number',
      label: 'Cheque #',
      mono: true,
      render: (_: unknown, row: any) => row.cheque_number,
    },
    {
      key: 'party_name',
      label: 'Party Name',
      render: (_: unknown, row: any) => <span className="font-medium">{row.party_name}</span>,
    },
    {
      key: 'bank_name',
      label: 'Bank',
      render: (_: unknown, row: any) => <span className="text-muted-foreground">{row.bank_name || '—'}</span>,
    },
    {
      key: 'amount',
      label: 'Amount (₹)',
      align: 'right' as const,
      mono: true,
      render: (_: unknown, row: any) => `₹${(row.amount || 0).toLocaleString('en-IN')}`,
    },
    {
      key: 'cheque_date',
      label: 'Date',
      render: (_: unknown, row: any) =>
        row.cheque_date ? new Date(row.cheque_date).toLocaleDateString('en-IN') : '—',
    },
    {
      key: 'cheque_type',
      label: 'Type',
      align: 'center' as const,
      render: (_: unknown, row: any) => (
        <StatusBadge status={row.cheque_type} variant={row.cheque_type === 'RECEIVED' ? 'success' : 'info'} />
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center' as const,
      render: (_: unknown, row: any) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <div className="animate-fade-in flex flex-col gap-6 pb-16">

      {/* ── Page Header ── */}
      <DataPageHeader
        title="Cheques Registry"
        count={data.length}
        description="Track issued and received cheques"
        actions={
          <>
            <FormRatingBadge context="payment" className="hidden sm:inline-flex" />
            <PageBtn
            variant="primary"
            icon={<Plus size={16} />}
            onClick={() => setShowForm(true)}
          >
            Record Cheque
          </PageBtn>
          </>
        }
      />

      {/* ── New Cheque Modal ── */}
      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Record New Cheque"
        maxWidth="max-w-2xl"
        footer={
          <>
            <PageBtn variant="ghost" onClick={() => setShowForm(false)}>Cancel</PageBtn>
            <PageBtn variant="primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save Cheque'}
            </PageBtn>
          </>
        }
      >
        <FormSection title="Cheque Details" columns={3}>
          <FormField label="Type" required>
            <select
              className={selectClass}
              value={form.cheque_type}
              onChange={e => setForm({ ...form, cheque_type: e.target.value })}
            >
              <option value="RECEIVED">Received from Party</option>
              <option value="ISSUED">Issued to Party</option>
            </select>
          </FormField>
          <FormField label="Cheque Number" required>
            <input
              className={inputClass}
              value={form.cheque_number}
              onChange={e => setForm({ ...form, cheque_number: e.target.value })}
              placeholder="6-digit number"
            />
          </FormField>
          <FormField label="Party Name" required>
            <input
              className={inputClass}
              value={form.party_name}
              onChange={e => setForm({ ...form, party_name: e.target.value })}
            />
          </FormField>
          <FormField label="Bank Name">
            <input
              className={inputClass}
              value={form.bank_name}
              onChange={e => setForm({ ...form, bank_name: e.target.value })}
              placeholder="e.g. HDFC Bank"
            />
          </FormField>
          <FormField label="Amount (₹)" required>
            <input
              type="number"
              className={inputClass}
              value={form.amount}
              onChange={e => setForm({ ...form, amount: Number(e.target.value) })}
              min={0}
            />
          </FormField>
          <FormField label="Cheque Date">
            <input
              type="date"
              className={inputClass}
              value={form.cheque_date}
              onChange={e => setForm({ ...form, cheque_date: e.target.value })}
            />
          </FormField>
          <FormField label="Status">
            <select
              className={selectClass}
              value={form.status}
              onChange={e => setForm({ ...form, status: e.target.value })}
            >
              <option value="PENDING">Pending (Not cleared)</option>
              <option value="CLEARED">Cleared</option>
              <option value="BOUNCED">Bounced / Returned</option>
            </select>
          </FormField>
        </FormSection>
      </Modal>

      {/* ── Search + Table ── */}
      <div className="flex flex-col gap-3">
        <div className="relative w-72">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            placeholder="Search by cheque# or party..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-transparent pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <DataTable
          columns={columns}
          rows={filtered}
          loading={loading}
          empty={
            <EmptyState
              icon={<FileText size={40} />}
              title="No cheques found"
              description="Record a new cheque to get started."
            />
          }
        />
      </div>
    </div>
  );
}
