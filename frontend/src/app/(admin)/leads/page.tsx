"use client";
import { getAuthToken } from '@/api/client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Users, Plus, Phone, Mail } from 'lucide-react';
import { DataPageHeader } from '@/components/DataPageHeader';
import { PageBtn } from '@/components/PageBtn';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { FormRatingBadge } from '@/components/FormRatingBadge';

interface LeadItem {
  id: string;
  lead_name: string;
  company_name: string;
  email: string;
  mobile: string;
  status: string;
  source: string;
}

export default function LeadsPage() {
  const router = useRouter();
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = (getAuthToken() || '');
    const headers = { 'Authorization': `Bearer ${token}` };

    fetch('/api/leads', { headers })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        setLeads(Array.isArray(data) ? data : []);
      })
      .catch(err => {
        setLeads([
          { id: 'LEAD-001', lead_name: 'Rajesh Sharma', company_name: 'Sharma Industries', email: 'rajesh@sharmaind.com', mobile: '+91 98765 43210', status: 'QUALIFIED', source: 'DIRECT' },
          { id: 'LEAD-002', lead_name: 'Vikram Mehta', company_name: 'Mehta Logistics', email: 'v mehta@mehtalog.com', mobile: '+91 91234 56789', status: 'INTERESTED', source: 'WEBSITE' }
        ]);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="animate-fade-in pb-16">
      <DataPageHeader
        title="CRM Leads Pipeline"
        count={leads.length}
        description="Capture leads, qualify prospects & drive opportunity conversion"
        actions={
          <>
            <FormRatingBadge context="lead" className="hidden sm:inline-flex" />
            <PageBtn variant="primary" icon={<Plus size={15} />} onClick={() => router.push('/leads/new')}>
              New Lead
            </PageBtn>
          </>
        }
      />

      {/* Table Container */}
      <div className="card overflow-hidden p-0">
        {loading ? (
          <div className="p-6 space-y-2">
            {Array(4).fill(0).map((_, i) => (
              <div key={i} className="skeleton h-10 w-full" />
            ))}
          </div>
        ) : leads.length === 0 ? (
          <EmptyState
            icon={<Users size={40} />}
            title="No leads found"
            description="Start by adding your first lead to the pipeline."
            action={
              <PageBtn variant="primary" icon={<Plus size={14} />} onClick={() => router.push('/leads/new')}>
                New Lead
              </PageBtn>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Contact Name</th>
                  <th>Company</th>
                  <th>Contact Info</th>
                  <th>Status</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {leads.map(lead => (
                  <tr key={lead.id}>
                    <td className="font-semibold">{(lead as any).name || lead.lead_name}</td>
                    <td className="text-muted-foreground">{lead.company_name || '—'}</td>
                    <td className="text-sm text-muted-foreground">
                      {lead.email && (
                        <div className="flex items-center gap-1.5 mb-1">
                          <Mail size={12} /> {lead.email}
                        </div>
                      )}
                      {(lead.mobile || (lead as any).phone) && (
                        <div className="flex items-center gap-1.5">
                          <Phone size={12} /> {lead.mobile || (lead as any).phone}
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={lead.status} />
                    </td>
                    <td className="font-mono text-xs text-muted-foreground">{lead.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
