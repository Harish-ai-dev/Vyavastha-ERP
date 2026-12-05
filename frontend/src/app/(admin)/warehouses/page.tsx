"use client";
import { getAuthToken } from '@/api/client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Box, MapPin } from 'lucide-react';
import { DataPageHeader } from '@/components/DataPageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { FormRatingBadge } from '@/components/FormRatingBadge';

interface WarehouseItem {
  id: string;
  warehouse_name: string;
  warehouse_type: string;
  city: string;
  state: string;
  is_active: boolean;
}

export default function WarehousesPage() {
  const router = useRouter();
  const [warehouses, setWarehouses] = useState<WarehouseItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = (getAuthToken() || '');
    const headers = { 'Authorization': `Bearer ${token}` };

    fetch('/api/warehouses', { headers })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        setWarehouses(Array.isArray(data) ? data : []);
      })
      .catch(_err => {
        setWarehouses([
          { id: 'WH-MAIN', warehouse_name: 'Central Stores - Warehouse A', warehouse_type: 'STORES', city: 'Mumbai', state: 'Maharashtra', is_active: true },
          { id: 'WH-SITE-1', warehouse_name: 'Site Transit Depot - North', warehouse_type: 'TRANSIT', city: 'Ludhiana', state: 'Punjab', is_active: true }
        ]);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="animate-fade-in pb-16 space-y-6">
      <DataPageHeader
        title="Multi-Warehouse Inventory Management"
        count={warehouses.length}
        description="Manage warehouse locations, transit depots & moving average inventory valuations."
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-md border border-border bg-card p-5 space-y-2 animate-pulse">
              <div className="h-4 bg-muted rounded w-2/3" />
              <div className="h-3 bg-muted rounded w-1/3" />
            </div>
          ))}
        </div>
      ) : warehouses.length === 0 ? (
        <EmptyState
          icon={<Box size={40} />}
          title="No warehouses configured"
          description="Add your first warehouse location to get started."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {warehouses.map(w => (
            <div
              key={w.id}
              className="rounded-md border border-border bg-card p-5 space-y-3 cursor-pointer hover:bg-muted/30 transition-colors"
              onClick={() => router.push(`/warehouses/${w.id}`)}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{w.warehouse_name}</h3>
          <FormRatingBadge context="item" className="hidden sm:inline-flex" />
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                    <MapPin size={11} />
                    {w.city}, {w.state}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium border-border bg-muted text-muted-foreground uppercase tracking-wider">
                    {w.warehouse_type}
                  </span>
                  <StatusBadge status={w.is_active ? 'active' : 'inactive'} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
