"use client";
import { getAuthToken } from '@/api/client';

import { useEffect, useState } from 'react';
import { Plus, Search, Box, AlertCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { DataPageHeader } from '@/components/DataPageHeader';
import { DataTable } from '@/components/DataTable';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { PageBtn } from '@/components/PageBtn';
import { FormRatingBadge } from '@/components/FormRatingBadge';

interface Asset {
  id: string;
  asset_name: string;
  asset_tag: string;
  category: string;
  status: string;
  location: string;
  purchase_date: string;
  purchase_cost: number;
}

export default function AssetsPage() {
  const router = useRouter();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [filtered, setFiltered] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const token = (getAuthToken() || '');
    const headers = {
      'Authorization': `Bearer ${token}`,
    };

    fetch('/api/assets/', { headers })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        const list = Array.isArray(data) ? data : (data.items || data.results || []);
        setAssets(list);
        setFiltered(list);
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    if (!q) {
      setFiltered(assets);
      return;
    }
    setFiltered(
      assets.filter(
        a =>
          a.asset_name?.toLowerCase().includes(q) ||
          a.asset_tag?.toLowerCase().includes(q) ||
          a.category?.toLowerCase().includes(q)
      )
    );
  }, [search, assets]);

  const fmt = (dateStr: string) => {
    if (!dateStr) return 'â€”';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const columns = [
    { key: 'asset_tag', label: 'Asset Tag', mono: true },
    { key: 'asset_name', label: 'Name' },
    { key: 'category', label: 'Category' },
    {
      key: 'status',
      label: 'Status',
      render: (val: unknown) => <StatusBadge status={(val as string) ?? ''} />,
    },
    {
      key: 'location',
      label: 'Location',
      render: (val: unknown) => (val as string) || 'â€”',
    },
    {
      key: 'purchase_date',
      label: 'Purchase Date',
      render: (val: unknown) => fmt(val as string),
    },
    {
      key: 'purchase_cost',
      label: 'Cost (â‚¹)',
      mono: true,
      align: 'right' as const,
      render: (val: unknown) => `â‚¹${Number(val ?? 0).toLocaleString('en-IN')}`,
    },
  ];

  return (
    <div className="animate-fade-in pb-16 space-y-6">
      <DataPageHeader
        title="Asset Registry"
        count={assets.length}
        description="Track and manage company equipment and assets."
        actions={<><FormRatingBadge context="asset" /><PageBtn variant="primary" icon={<Plus size={14} />} onClick={() => router.push('/assets/new')}>New Asset</PageBtn></>}
      />

      {/* Search bar */}
      <div className="flex items-center gap-2">
        <div className="relative w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search assets by name or tag..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-ring"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {error ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 border border-dashed border-border rounded-md text-center">
          <AlertCircle size={32} className="text-red-400" />
          <p className="text-sm font-medium text-foreground">Failed to load assets</p>
          <p className="text-sm text-muted-foreground max-w-xs">{error}</p>
        </div>
      ) : (
        <DataTable
          columns={columns as any}
          rows={filtered as any}
          loading={loading}
          onRowClick={(row: any) => router.push(`/assets/${row.id}`)}
          empty={
            <EmptyState
              icon={<Box size={40} />}
              title="No Assets Found"
              description="There are no assets matching your criteria."
            />
          }
        />
      )}
    </div>
  );
}

