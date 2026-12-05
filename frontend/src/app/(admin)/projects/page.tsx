"use client";
import { getAuthToken } from '@/api/client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FolderCheck, Plus } from 'lucide-react';
import { DataPageHeader } from '@/components/DataPageHeader';
import { PageBtn } from '@/components/PageBtn';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { FormRatingBadge } from '@/components/FormRatingBadge';

interface ProjectItem {
  id: string;
  project_name: string;
  project_type: string;
  customer_name: string;
  status: string;
  percent_complete: number;
  estimated_revenue: number;
  actual_revenue: number;
  actual_cost: number;
  gross_profit: number;
  profit_margin_pct: number;
  task_count: number;
}

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = (getAuthToken() || '');
    const headers = { 'Authorization': `Bearer ${token}` };

    fetch('/api/projects', { headers })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        setProjects(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setProjects([]);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="animate-fade-in pb-16">
      <DataPageHeader
        title="Project Costing & P&L Analytics"
        count={projects.length}
        description="Real-time Project Revenue, Costing, Gross Margin % & Task Completion"
        actions={
          <PageBtn variant="primary" icon={<Plus size={15} />} onClick={() => router.push('/projects/new')}>
            New Project
          </PageBtn>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {Array(2).fill(0).map((_, i) => (
            <div key={i} className="card p-6 space-y-4">
              <div className="skeleton h-6 w-2/3" />
              <div className="skeleton h-4 w-1/3" />
              <div className="skeleton h-3 w-full" />
              <div className="grid grid-cols-3 gap-3">
                <div className="skeleton h-16 rounded-md" />
                <div className="skeleton h-16 rounded-md" />
                <div className="skeleton h-16 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderCheck size={40} />}
          title="No projects found"
          description="Create your first project to start tracking costs and revenue."
          action={
            <PageBtn variant="primary" icon={<Plus size={14} />} onClick={() => router.push('/projects/new')}>
              New Project
            </PageBtn>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map(p => (
            <div key={p.id} className="card p-6 space-y-4">
              <div className="flex justify-between items-start gap-3">
                <div>
                  <h3 className="text-base font-semibold text-foreground">{p.project_name}</h3>
          <FormRatingBadge context="work-order" className="hidden sm:inline-flex" />
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {p.customer_name || 'Internal Project'} &bull; {p.task_count} Tasks
                  </p>
                </div>
                <StatusBadge status={p.status.replace(/_/g, ' ')} />
              </div>

              {/* Completion Progress Bar */}
              <div>
                <div className="flex justify-between text-xs font-medium text-muted-foreground mb-1">
                  <span>Progress</span>
                  <span>{p.percent_complete}% Completed</span>
                </div>
                <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${p.percent_complete}%` }}
                  />
                </div>
              </div>

              {/* Profitability Stats */}
              <div className="grid grid-cols-3 gap-3 pt-1">
                <div className="rounded-md border border-border bg-card px-3 py-2">
                  <div className="text-[11px] text-muted-foreground">Actual Revenue</div>
                  <div className="font-semibold text-foreground text-sm font-mono mt-0.5">
                    ₹{Number(p.actual_revenue).toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-card px-3 py-2">
                  <div className="text-[11px] text-muted-foreground">Actual Expenses</div>
                  <div className="font-semibold text-red-400 text-sm font-mono mt-0.5">
                    ₹{Number(p.actual_cost).toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-card px-3 py-2">
                  <div className="text-[11px] text-muted-foreground">Gross Margin</div>
                  <div className="font-semibold text-emerald-400 text-sm font-mono mt-0.5">
                    {p.profit_margin_pct}%
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
