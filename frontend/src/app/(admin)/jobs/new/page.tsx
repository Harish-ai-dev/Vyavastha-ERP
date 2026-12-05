"use client";
import { getAuthToken } from '@/api/client';
import { FormRatingBadge } from '@/components/FormRatingBadge';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Save, Wrench, User, Building2, Calendar, FileText, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { LocalTableSearchModal } from '@/components/LocalTableSearchModal';
import { CustomDatePickerModal } from '@/components/CustomDatePickerModal';

const getHeaders = () => ({
  'Authorization': `Bearer ${(getAuthToken() || '')}`,
  'Content-Type': 'application/json',
});

const JOB_TYPES = ['INSTALLATION', 'MAINTENANCE', 'REPAIR', 'INSPECTION', 'DISPATCH', 'OTHER'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const STATUSES = ['PENDING', 'ASSIGNED', 'TRAVELING', 'ON_SITE', 'COMPLETED', 'CANCELLED'];

export default function JobFormPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string | undefined;
  const isEdit = !!id;

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  
  // Search Modals
  const [isCustomerSearchOpen, setIsCustomerSearchOpen] = useState(false);
  const [isEmployeeSearchOpen, setIsEmployeeSearchOpen] = useState(false);
  const [isDateSearchOpen, setIsDateSearchOpen] = useState(false);

  // Data
  const [employees, setEmployees] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);

  // Form State
  const [form, setForm] = useState({
    customer_id: '',
    job_type: 'MAINTENANCE',
    priority: 'MEDIUM',
    status: 'PENDING',
    description: '',
    scheduled_date: '',
    assigned_employee_id: '',
    site_location: '',
    notes: ''
  });

  const customerName = customers.find(c => c.id === form.customer_id)?.party_name || '';
  const employeeName = employees.find(e => e.id === form.assigned_employee_id)?.full_name || employees.find(e => e.id === form.assigned_employee_id)?.emp_id || '';

  useEffect(() => {
    Promise.all([
      fetch('/api/employees/', { headers: getHeaders() }).then(r => r.ok ? r.json() : []),
      fetch('/api/customers', { headers: getHeaders() }).then(r => r.ok ? r.json() : [])
    ]).then(([emps, custs]) => {
      setEmployees(Array.isArray(emps) ? emps : []);
      setCustomers(Array.isArray(custs) ? custs : []);
    }).catch(console.error);

    if (isEdit) {
      fetch(`/api/jobs/${id}`, { headers: getHeaders() })
        .then(r => r.json())
        .then(data => {
          setForm({
            customer_id: data.customer_id || '',
            job_type: data.job_type || 'MAINTENANCE',
            priority: data.priority || 'MEDIUM',
            status: data.status || 'PENDING',
            description: data.description || '',
            scheduled_date: data.scheduled_date ? data.scheduled_date.split('T')[0] : '',
            assigned_employee_id: data.assigned_employee_id || '',
            site_location: data.site_location || '',
            notes: data.notes || ''
          });
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [id, isEdit]);

  const handleSave = async () => {
    if (!form.description) { return toast.error('Description is required'); }
    if (!form.job_type) { return toast.error('Job Type is required'); }
    
    setSaving(true);
    try {
      const url = isEdit ? `/api/jobs/${id}` : '/api/jobs/';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: getHeaders(), body: JSON.stringify(form) });
      if (!res.ok) throw new Error(await res.text());
      toast.success(isEdit ? 'Work order updated!' : 'Work order created!');
      router.push('/jobs');
    } catch (e: any) { 
      toast.error(e.message || 'Save failed'); 
    } finally { 
      setSaving(false); 
    }
  };

  const updateForm = (field: string, value: any) => setForm(prev => ({ ...prev, [field]: value }));

  const inputStyle = "w-full bg-background border border-border rounded-xl px-3.5 py-2.5 text-foreground text-sm font-medium outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-colors";
  const labelStyle = "block text-xs font-bold text-foreground uppercase tracking-wide mb-1.5";

  if (loading) {
    return (
      <div className="h-96 flex items-center justify-center text-muted-foreground text-sm">
        Loading work order form...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-20 animate-fade-in font-sans text-foreground">
      
      {/* Top Action Bar */}
      <div className="flex items-center justify-between py-4 mb-4">
        <button 
          onClick={() => router.back()} 
          className="bg-card hover:bg-muted border border-border rounded-xl px-4 py-2.5 text-muted-foreground hover:text-foreground cursor-pointer text-sm font-semibold flex items-center gap-2 transition-colors"
        >
          <ArrowLeft size={16}/> Back
        </button>

        <div className="flex items-center gap-3">
          <FormRatingBadge context="work-order" />
          <button 
            onClick={handleSave} 
            disabled={saving} 
            className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Save size={16}/> {saving ? 'Saving...' : 'Save Work Order'}
          </button>
        </div>
      </div>

      <form autoComplete="off" className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); handleSave(); }}>
        
        {/* Header Meta Box */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight m-0 flex items-center gap-2.5">
                <Wrench size={26} className="text-amber-500" /> {isEdit ? 'Edit Work Order' : 'New Work Order'}
              </h1>
              <p className="text-muted-foreground text-sm mt-1">Service dispatch, maintenance tickets, and field jobs.</p>
            </div>
            
            <div className="flex flex-wrap gap-3">
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1">Status</label>
                <select 
                  value={form.status}
                  onChange={e => updateForm('status', e.target.value)}
                  className="bg-background border border-border rounded-xl px-3 py-2 text-sm font-bold outline-none cursor-pointer focus:border-amber-500"
                >
                  {STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1">Priority</label>
                <select 
                  value={form.priority}
                  onChange={e => updateForm('priority', e.target.value)}
                  className="bg-background border border-border rounded-xl px-3 py-2 text-sm font-bold outline-none cursor-pointer focus:border-amber-500"
                >
                  {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelStyle}>Job Type</label>
              <select 
                value={form.job_type}
                onChange={e => updateForm('job_type', e.target.value)}
                className={inputStyle}
              >
                {JOB_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
            
            <div className="md:col-span-2">
              <label className={labelStyle}>Short Description *</label>
              <input 
                type="text" 
                autoComplete="off" 
                value={form.description} 
                onChange={e => updateForm('description', e.target.value)} 
                placeholder="What needs to be serviced or installed?"
                className={inputStyle} 
              />
            </div>
          </div>
        </div>

        {/* Dispatch & Assignment */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col gap-6">
          <div>
            <h2 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
              <Building2 size={16} className="text-amber-500" /> Dispatch Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelStyle}>Customer / Related Party</label>
                <div 
                  onClick={() => setIsCustomerSearchOpen(true)}
                  className={`${inputStyle} flex justify-between items-center cursor-pointer`}
                >
                  <span className={customerName ? 'text-foreground font-semibold' : 'text-muted-foreground font-normal'}>
                    {customerName || `Select Customer (Optional)...`}
                  </span>
                  <Search size={16} className="text-muted-foreground" />
                </div>
              </div>

              <div>
                <label className={labelStyle}>Site Location</label>
                <input 
                  type="text" 
                  autoComplete="off"
                  value={form.site_location}
                  onChange={e => updateForm('site_location', e.target.value)}
                  placeholder="Where is this job taking place?"
                  className={inputStyle}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-border" />

          <div>
            <h2 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
              <User size={16} className="text-amber-500" /> Assignment & Schedule
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelStyle}>Assign To (Employee)</label>
                <div 
                  onClick={() => setIsEmployeeSearchOpen(true)}
                  className={`${inputStyle} flex justify-between items-center cursor-pointer`}
                >
                  <span className={employeeName ? 'text-foreground font-semibold' : 'text-muted-foreground font-normal'}>
                    {employeeName || `Select Employee...`}
                  </span>
                  <Search size={16} className="text-muted-foreground" />
                </div>
              </div>

              <div>
                <label className={labelStyle}>Scheduled Date</label>
                <div 
                  onClick={() => setIsDateSearchOpen(true)}
                  className={`${inputStyle} flex justify-between items-center cursor-pointer`}
                >
                  <span className={form.scheduled_date ? 'text-foreground font-semibold' : 'text-muted-foreground font-normal'}>
                    {form.scheduled_date ? new Date(form.scheduled_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Select Date...'}
                  </span>
                  <Calendar size={16} className="text-muted-foreground" />
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-border" />

          <div>
            <h2 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
              <FileText size={16} className="text-amber-500" /> Internal Notes & Instructions
            </h2>
            <textarea 
              value={form.notes}
              onChange={e => updateForm('notes', e.target.value)}
              placeholder="Special instructions or safety guidelines for the technician..."
              rows={3}
              className={`${inputStyle} w-full resize-none`}
            />
          </div>
        </div>
      </form>

      {/* Search Modals */}
      <LocalTableSearchModal
        isOpen={isCustomerSearchOpen}
        onClose={() => setIsCustomerSearchOpen(false)}
        title="Select Customer"
        placeholder="Search by name, gstin..."
        options={customers.map(c => ({ id: c.id, name: c.party_name, subtext: c.gstin || 'Unregistered' }))}
        onSelect={(opt) => {
          updateForm('customer_id', opt.id);
          setIsCustomerSearchOpen(false);
        }}
      />
      
      <LocalTableSearchModal
        isOpen={isEmployeeSearchOpen}
        onClose={() => setIsEmployeeSearchOpen(false)}
        title="Assign Employee"
        placeholder="Search by name, role..."
        options={employees.map(e => ({ id: e.id, name: e.full_name || e.emp_id, subtext: e.role || 'Employee' }))}
        onSelect={(opt) => {
          updateForm('assigned_employee_id', opt.id);
          setIsEmployeeSearchOpen(false);
        }}
      />
      
      <CustomDatePickerModal
        isOpen={isDateSearchOpen}
        onClose={() => setIsDateSearchOpen(false)}
        onSelect={(date) => updateForm('scheduled_date', date)}
        currentDate={form.scheduled_date}
        title="Schedule Date"
      />
    </div>
  );
}
