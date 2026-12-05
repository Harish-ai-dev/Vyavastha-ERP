"use client";
import { getAuthToken } from '@/api/client';
import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, Printer, FileText, User, Edit2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { FormRatingBadge } from '@/components/FormRatingBadge';

const getHeaders = () => ({
  'Authorization': `Bearer ${(getAuthToken() || '')}`,
  'Content-Type': 'application/json',
});

export default function PartyLedgerPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  const [party, setParty] = useState<any>(null);
  const [statement, setStatement] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<any>({});

  useEffect(() => {
    setMounted(true);
    // Fetch party details
    fetch(`/api/customers/${id}`, { headers: getHeaders() })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) { setParty(data); setFormData(data); }
      })
      .catch(console.error);

    // Fetch ledger statement
    fetch(`/api/accounting/reports/party-ledger/${id}`, { headers: getHeaders() })
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        setStatement(data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  
  const handleSave = async () => {
    try {
      const res = await fetch(`/api/customers/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(formData)
      });
      if (!res.ok) throw new Error('Failed to update');
      const data = await res.json();
      setParty(data);
      setIsEditing(false);
      toast.success('Account updated successfully');
    } catch (e) {
      toast.error('Failed to update account');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className={`transition-all duration-700 ease-out ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'} pb-12 flex flex-col gap-8`}>
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * {
            visibility: hidden;
            background: white !important;
            color: black !important;
          }
          #print-area, #print-area * {
            visibility: visible;
          }
          #print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 20px;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
          .print-header {
            text-align: center;
            margin-bottom: 2rem;
            border-bottom: 2px solid #000;
            padding-bottom: 1rem;
            color: black !important;
          }
          .print-table th, .print-table td {
            color: black !important;
            border-color: #ccc !important;
          }
          .print-table th {
            background-color: transparent !important;
            border-bottom: 2px solid black !important;
          }
        }
      `}} />

      {/* Background Glow */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none -z-10 no-print">
        <div className="absolute top-[20%] right-[10%] w-[30rem] h-[30rem] rounded-full bg-blue-600/10 blur-[120px]" />
      </div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 no-print">
        <div>
          <button onClick={() => router.back()} className="flex items-center gap-2 text-slate-400 hover:text-white mb-4 transition-colors">
            <ArrowLeft size={16} /> Back to Master Accounts
          </button>
          <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-br from-white to-slate-400 mb-2 tracking-tight flex items-center gap-3">
            <User size={32} className="text-blue-400" /> Statement of Accounts
          </h1>
          <p className="text-slate-400 text-sm md:text-base">{party?.party_name || 'Loading...'}</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <FormRatingBadge context="account" />
          <button onClick={() => router.push(`/accounts/${id}/edit`)} className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-5 py-3 rounded-xl font-bold text-sm transition-all cursor-pointer">
            <Edit2 size={16} />
            Edit Party Master
          </button>
          <button onClick={handlePrint} className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-[0_0_25px_rgba(59,130,246,0.25)] transition-all">
            <Printer size={18} />
            Print Ledger
          </button>
        </div>
      </div>

      <div id="print-area" className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden relative print:bg-white print:border-none print:shadow-none print:rounded-none">
        
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-indigo-500 opacity-50 no-print" />

        <div className="hidden print:block print-header">
          <h1 className="text-3xl font-bold uppercase mb-2">Statement of Accounts</h1>
          <h2 className="text-xl font-semibold">{party?.party_name || 'Party Name'}</h2>
          <p>{party?.contact_phone ? `Phone: ${party.contact_phone}` : ''}</p>
          <p>{party?.gstin ? `GSTIN: ${party.gstin}` : ''}</p>
        </div>

        <div className="p-6 border-b border-border no-print">
          {isEditing ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">Party Name</label>
                <input value={formData.party_name || ''} onChange={e => setFormData({...formData, party_name: e.target.value})} className="w-full bg-background border border-border rounded-xl p-2.5 text-foreground text-sm focus:border-primary outline-none transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">Group Name</label>
                <input value={formData.group_name || ''} onChange={e => setFormData({...formData, group_name: e.target.value})} className="w-full bg-background border border-border rounded-xl p-2.5 text-foreground text-sm focus:border-primary outline-none transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">GSTIN</label>
                <input value={formData.gstin || ''} onChange={e => setFormData({...formData, gstin: e.target.value})} className="w-full bg-background border border-border rounded-xl p-2.5 text-foreground text-sm focus:border-primary outline-none transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">Contact Name</label>
                <input value={formData.contact_name || ''} onChange={e => setFormData({...formData, contact_name: e.target.value})} className="w-full bg-background border border-border rounded-xl p-2.5 text-foreground text-sm focus:border-primary outline-none transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">Contact Phone</label>
                <input value={formData.contact_phone || ''} onChange={e => setFormData({...formData, contact_phone: e.target.value})} className="w-full bg-background border border-border rounded-xl p-2.5 text-foreground text-sm focus:border-primary outline-none transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">State Code</label>
                <input value={formData.state_code || ''} onChange={e => setFormData({...formData, state_code: e.target.value})} className="w-full bg-background border border-border rounded-xl p-2.5 text-foreground text-sm focus:border-primary outline-none transition-colors" />
              </div>
            </div>
          ) : (
            <div>
              <h2 className="text-xl font-bold text-foreground">{party?.party_name}</h2>
              <div className="flex flex-wrap gap-4 mt-2 text-sm text-muted-foreground">
                {party?.gstin && <span>GSTIN: <span className="font-mono text-foreground font-semibold">{party.gstin}</span></span>}
                {party?.group_name && <span className="uppercase text-primary font-bold tracking-wider">{party.group_name.replace(/_/g, ' ')}</span>}
                {party?.contact_phone && <span>Phone: <span className="text-foreground">{party.contact_phone}</span></span>}
                {party?.contact_name && <span>Contact: <span className="text-foreground">{party.contact_name}</span></span>}
              </div>
            </div>
          )}
        </div>


        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse print-table">
            <thead>
              <tr className="bg-muted/40 border-b border-border text-xs font-bold text-muted-foreground uppercase tracking-wider print:bg-transparent print:border-b-2 print:border-black">
                <th className="p-5 pl-8 whitespace-nowrap">Date</th>
                <th className="p-5">Particulars</th>
                <th className="p-5 text-right">Debit</th>
                <th className="p-5 text-right">Credit</th>
                <th className="p-5 text-right pr-8 whitespace-nowrap">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm print:divide-slate-300">
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="no-print">
                    <td className="p-5 pl-8"><div className="h-4 bg-muted rounded w-24 animate-pulse"></div></td>
                    <td className="p-5">
                      <div className="h-4 bg-muted rounded w-48 animate-pulse mb-2"></div>
                      <div className="h-3 bg-muted rounded w-32 animate-pulse"></div>
                    </td>
                    <td className="p-5"><div className="h-4 bg-muted rounded w-20 animate-pulse ml-auto"></div></td>
                    <td className="p-5"><div className="h-4 bg-muted rounded w-20 animate-pulse ml-auto"></div></td>
                    <td className="p-5 pr-8"><div className="h-4 bg-muted rounded w-24 animate-pulse ml-auto"></div></td>
                  </tr>
                ))
              ) : statement.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-16 text-center text-muted-foreground">
                    <FileText size={48} className="mx-auto mb-4 opacity-20" />
                    <p className="text-lg">No transactions found.</p>
                    <p className="text-sm mt-1">This ledger does not have any posted journal entries.</p>
                  </td>
                </tr>
              ) : (
                statement.map((row, idx) => (
                  <tr key={idx} className="hover:bg-muted/40 transition-colors print:hover:bg-transparent group">
                    <td className="p-5 pl-8 text-muted-foreground whitespace-nowrap group-hover:text-foreground transition-colors">{new Date(row.date).toLocaleDateString()}</td>
                    <td className="p-5">
                      <div className="font-bold text-foreground">{row.reference_type} {row.reference_id ? `- ${row.reference_id}` : ''}</div>
                      {row.description && <div className="text-xs text-muted-foreground mt-1">{row.description}</div>}
                    </td>
                    <td className="p-5 text-right font-mono font-medium text-emerald-600 dark:text-emerald-400 transition-colors">{row.debit > 0 ? `₹${row.debit.toLocaleString()}` : ''}</td>
                    <td className="p-5 text-right font-mono font-medium text-rose-600 dark:text-rose-400 transition-colors">{row.credit > 0 ? `₹${row.credit.toLocaleString()}` : ''}</td>
                    <td className="p-5 text-right font-mono font-bold text-foreground pr-8 whitespace-nowrap">
                      {Math.abs(row.running_balance).toLocaleString()} {row.running_balance > 0 ? 'Dr' : row.running_balance < 0 ? 'Cr' : ''}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {!loading && statement.length > 0 && (
              <tfoot>
                <tr className="bg-white/[0.03] border-t border-white/10 font-black text-white print:bg-transparent print:border-black print:border-t-2">
                  <td colSpan={2} className="p-5 text-right text-slate-400">Closing Balance</td>
                  <td className="p-5 text-right font-mono text-emerald-400">
                    ₹{statement.reduce((acc, curr) => acc + curr.debit, 0).toLocaleString()}
                  </td>
                  <td className="p-5 text-right font-mono text-red-400">
                    ₹{statement.reduce((acc, curr) => acc + curr.credit, 0).toLocaleString()}
                  </td>
                  <td className="p-5 text-right font-mono pr-8">
                    {Math.abs(statement[statement.length - 1].running_balance).toLocaleString()} {statement[statement.length - 1].running_balance > 0 ? 'Dr' : statement[statement.length - 1].running_balance < 0 ? 'Cr' : ''}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
