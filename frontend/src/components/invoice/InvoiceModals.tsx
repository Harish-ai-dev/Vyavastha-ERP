import React from 'react';
import { Truck, Wallet, X, FileText, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/api/client';

// -----------------------------------------------------
// TRANSPORT MODAL
// -----------------------------------------------------
const IS: React.CSSProperties = {
  width: '100%', padding: '12px 16px', background: 'rgba(19, 26, 42, 0.4)',
  border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px',
  color: '#fff', fontSize: '13px', outline: 'none', transition: 'border-color 0.2s', boxSizing: 'border-box'
};

export function TransportModal({ open, setOpen, transport, setTransport, onSave, readOnly }: any) {
  if (!open) return null;

  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(20px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}
    >
      <div style={{ background: 'linear-gradient(145deg, rgba(30,41,59,0.8), rgba(15,23,42,0.95))', backdropFilter: 'blur(24px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', width: '100%', maxWidth: '800px', boxShadow: '0 40px 100px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.05)', overflow: 'hidden' }}>
        
        {/* Header */}
        <div style={{ padding: '24px 32px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'linear-gradient(135deg, rgba(56,189,248,0.2), rgba(2,132,199,0.2))', border: '1px solid rgba(56,189,248,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.1)' }}>
              <Truck size={24} color="#38bdf8" />
            </div>
            <div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#fff', letterSpacing: '-0.02em', lineHeight: 1.2 }}>Transportation & Logistics</div>
              <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.5)', marginTop: '4px', fontWeight: 500 }}>
                Comprehensive shipping, carrier, and freight details
              </div>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#9CA3AF', cursor: 'pointer', borderRadius: '10px', padding: '10px', display: 'flex', alignItems: 'center' }}
            className="hover:text-white hover:bg-white/10 hover:border-white/20 transition-all"
          >
            <X size={18} />
          </button>
        </div>
        
        {/* Content */}
        <div style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '32px' }}>
          
          {/* Section 1: Carrier & Vehicle */}
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#38bdf8', marginBottom: '16px', letterSpacing: '0.02em', textTransform: 'uppercase' }}>Carrier Information</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px' }}>
              {([
                ['Transporter Name', 'transporter_name', 'text', 'Logistics Company Name'],
                ['Transporter ID / GSTIN', 'transporter_id', 'text', 'Carrier GSTIN'],
                ['Vehicle Number', 'vehicle_number', 'text', 'Vehicle Registration'],
                ['Mode of Transport', 'transport_mode', 'text', 'Select mode'],
                ['Vehicle Type', 'vehicle_type', 'text', 'Regular / ODC'],
                ['Distance (Km)', 'distance', 'number', 'Approximate Distance'],
              ] as const).map(([label, field, type, ph]) => (
                <div key={field}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'rgba(255,255,255,0.7)', marginBottom: '8px' }}>{label}</label>
                  {field === 'transport_mode' ? (
                    readOnly ? (
                      <input
                        type="text" placeholder={ph} value={transport[field] as string || ''}
                        readOnly={true}
                        style={{ ...IS, background: 'rgba(0,0,0,0.2)', padding: '14px 16px', fontSize: '14px', cursor: 'not-allowed' }}
                        className="opacity-70"
                      />
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <select
                          value={['Road', 'Rail', 'Air', 'Ship', ''].includes(transport[field] || '') ? (transport[field] || '') : 'Other'}
                          onChange={e => {
                            if (e.target.value !== 'Other') setTransport((t: any) => ({ ...t, [field]: e.target.value }));
                            else setTransport((t: any) => ({ ...t, [field]: '__CUSTOM__' }));
                          }}
                          style={{ ...IS, background: 'rgba(0,0,0,0.2)', padding: '14px 16px', fontSize: '14px', cursor: 'pointer' }}
                          className="focus:border-blue-400/40 hover:border-white/20 transition-all"
                        >
                          <option value="" className="bg-slate-900 text-white">Select mode (No Default)</option>
                          <option value="Road" className="bg-slate-900 text-white">Road</option>
                          <option value="Rail" className="bg-slate-900 text-white">Rail</option>
                          <option value="Air" className="bg-slate-900 text-white">Air</option>
                          <option value="Ship" className="bg-slate-900 text-white">Ship</option>
                          <option value="Other" className="bg-slate-900 text-white">Custom / Add New...</option>
                        </select>
                        {!['Road', 'Rail', 'Air', 'Ship', ''].includes(transport[field] || '') && (
                          <input
                            type="text" placeholder="Type new mode..." value={transport[field] === '__CUSTOM__' ? '' : transport[field]}
                            onChange={e => setTransport((t: any) => ({ ...t, [field]: e.target.value }))}
                            style={{ ...IS, background: 'rgba(0,0,0,0.4)', padding: '14px 16px', fontSize: '14px', border: '1px dashed rgba(56,189,248,0.4)', cursor: 'text' }}
                            className="focus:border-blue-400/80 hover:border-blue-400/40 transition-all"
                          />
                        )}
                      </div>
                    )
                  ) : (
                    <input
                      type={type} placeholder={ph} value={transport[field] as string || ''}
                      readOnly={true} // Forced readOnly as requested
                      onChange={e => setTransport((t: any) => ({ ...t, [field]: e.target.value }))} 
                      style={{ ...IS, background: 'rgba(0,0,0,0.2)', padding: '14px 16px', fontSize: '14px', cursor: 'not-allowed' }}
                      className="opacity-70"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Section 2: Tracking & Delivery */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '32px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'rgba(255,255,255,0.7)', marginBottom: '8px' }}>LR / GR Number</label>
              <input
                type="text" placeholder="Receipt / Consignment No." value={transport.lr_number || ''}
                readOnly={true} // Forced readOnly as requested
                onChange={e => setTransport((t: any) => ({ ...t, lr_number: e.target.value }))} 
                style={{ ...IS, background: 'rgba(0,0,0,0.2)', padding: '14px 16px', fontSize: '14px', cursor: 'not-allowed' }}
                className="opacity-70"
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'rgba(255,255,255,0.7)', marginBottom: '8px' }}>Expected Delivery Date</label>
              <input
                type="date" value={transport.delivery_date || ''}
                readOnly={true} // Forced readOnly as requested
                onChange={e => setTransport((t: any) => ({ ...t, delivery_date: e.target.value }))} 
                style={{ ...IS, background: 'rgba(0,0,0,0.2)', padding: '14px 16px', fontSize: '14px', colorScheme: 'dark', cursor: 'not-allowed' }}
                className="opacity-70"
              />
            </div>
          </div>

        </div>
        
        {/* Footer */}
        <div style={{ padding: '20px 32px', background: 'rgba(0,0,0,0.2)', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'flex-end', gap: '14px' }}>
          <button
            onClick={() => setOpen(false)}
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#E5E7EB', padding: '12px 28px', borderRadius: '12px', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}
            className="hover:text-white hover:bg-white/10 hover:border-white/20 transition-all"
          >
            {readOnly ? 'Close' : 'Cancel'}
          </button>
          {!readOnly && (
            <button
              onClick={() => { setOpen(false); if (onSave) onSave(); }}
              style={{ background: 'linear-gradient(135deg, #0284c7, #0369a1)', border: '1px solid rgba(56,189,248,0.4)', color: '#fff', padding: '12px 32px', borderRadius: '12px', fontSize: '14px', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 20px rgba(2,132,199,0.5), inset 0 1px 0 rgba(255,255,255,0.2)' }}
              className="hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              Confirm & Save
            </button>
          )}
        </div>

      </div>
    </div>
  );
}

// -----------------------------------------------------
// ADJUSTMENT MODAL
// -----------------------------------------------------
export function AdjustmentModal({ open, setOpen, adjustment, setAdjustment }: any) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/80 z-[9998] flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 w-full max-w-[440px] shadow-xl animate-fade-in">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2.5">
            <div className="bg-zinc-800 rounded-md p-2"><Wallet size={18} className="text-zinc-300"/></div>
            <h2 className="text-lg font-semibold text-white m-0 tracking-tight">Account Adjustment</h2>
          </div>
          <button onClick={() => setOpen(false)} className="bg-transparent border-none text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer p-1"><X size={18}/></button>
        </div>
        
        <div className="flex flex-col gap-4 mb-6">
          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1.5">Adjustment Amount (₹)</label>
            <input type="number" placeholder="e.g. -50.00 or 10.00" value={adjustment.amount || ''} 
              onChange={e => setAdjustment((a: any) => ({ ...a, amount: Number(e.target.value) }))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-3 text-lg font-semibold text-zinc-100 focus:outline-none focus:border-zinc-600 focus:ring-1 focus:ring-zinc-600 transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1.5">Reason</label>
            <input type="text" placeholder="e.g. Round Off" value={adjustment.reason} 
              onChange={e => setAdjustment((a: any) => ({ ...a, reason: e.target.value }))}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-200 focus:outline-none focus:border-zinc-600 focus:ring-1 focus:ring-zinc-600 transition-colors"
            />
          </div>
        </div>
        
        <div className="pt-4 border-t border-zinc-800/50">
          <button onClick={() => setOpen(false)} className="w-full py-2.5 bg-white text-black border-none rounded-md font-semibold cursor-pointer text-sm hover:bg-zinc-200 transition-colors">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------
// PRINT MODAL
// -----------------------------------------------------
export function PrintModal({ open, setOpen, invoiceId, pdfGenerating, setPdfGenerating }: any) {
  if (!open) return null;

  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(16px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}
    >
      <div style={{ background: 'linear-gradient(135deg, rgba(30,41,59,0.7), rgba(15,23,42,0.8))', backdropFilter: 'blur(16px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '20px', width: '100%', maxWidth: '540px', boxShadow: '0 32px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.04)', overflow: 'hidden' }}>
        
        {/* Header */}
        <div style={{ padding: '20px 28px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'rgba(168,85,247,0.12)', border: '1px solid rgba(168,85,247,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FileText size={20} color="#A855F7" />
            </div>
            <div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: '#fff', lineHeight: 1 }}>Print Template</div>
              <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '5px', fontWeight: 500 }}>
                Select a layout to generate your Invoice PDF
              </div>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#9CA3AF', cursor: 'pointer', borderRadius: '8px', padding: '8px', display: 'flex', alignItems: 'center' }}
            className="hover:text-white hover:bg-white/10 transition-all"
          >
            <X size={16} />
          </button>
        </div>
        
        {/* Content */}
        <div style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {[
            { id: 'nexa_classic', title: 'Nexa Classic GST', desc: 'Official GST layout with HSN breakdowns.' },
            { id: 'tax_invoice', title: 'Vyavastha', desc: 'Advanced layout for massive invoices.' }
          ].map(tpl => (
            <div 
              key={tpl.id}
              onClick={async () => {
                if (pdfGenerating) return;
                setPdfGenerating(true);
                const toastId = toast.loading(`Generating ${tpl.title}...`, { id: 'pdf' });
                try {
                  const target = invoiceId || 'INV-001';
                  const url = await api.downloadInvoicePDF(target, tpl.id);
                  toast.success('Generated!', { id: toastId });
                  window.open(url, '_blank');
                  setOpen(false);
                } catch(e) {
                  toast.error('Failed to generate PDF', { id: toastId });
                } finally {
                  setPdfGenerating(false);
                }
              }}
              style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '16px' }}
              className="hover:bg-white/5 hover:border-purple-500/30 transition-all group"
            >
              <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '10px', padding: '10px' }} className="group-hover:bg-purple-500/20 group-hover:text-purple-400 transition-colors text-gray-400">
                <FileText size={24} />
              </div>
              <div>
                <h4 style={{ margin: 0, color: '#fff', fontSize: '15px', fontWeight: 600, marginBottom: '4px' }}>{tpl.title}</h4>
                <p style={{ margin: 0, color: 'rgba(255,255,255,0.5)', fontSize: '13px' }}>{tpl.desc}</p>
              </div>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}

// -----------------------------------------------------
// SETTLEMENT MODAL
// -----------------------------------------------------
export function SettlementModal({ open, setOpen, settlement, setSettlement, onSave, grandTotal }: any) {
  if (!open) return null;

  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(16px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}
    >
      <div style={{ background: 'linear-gradient(135deg, rgba(30,41,59,0.7), rgba(15,23,42,0.8))', backdropFilter: 'blur(16px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '20px', width: '100%', maxWidth: '540px', boxShadow: '0 32px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.04)', overflow: 'hidden' }}>
        
        {/* Header */}
        <div style={{ padding: '20px 28px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle size={20} color="#22C55E" />
            </div>
            <div>
              <div style={{ fontSize: '16px', fontWeight: 700, color: '#fff', lineHeight: 1 }}>Account Settlement</div>
              <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '5px', fontWeight: 500 }}>
                Record payment details for this invoice
              </div>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#9CA3AF', cursor: 'pointer', borderRadius: '8px', padding: '8px', display: 'flex', alignItems: 'center' }}
            className="hover:text-white hover:bg-white/10 transition-all"
          >
            <X size={16} />
          </button>
        </div>
        
        {/* Content */}
        <div style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* Amount Box */}
          <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'rgba(255,255,255,0.7)' }}>Amount Paid (₹)</label>
              <button 
                onClick={() => setSettlement((s: any) => ({ ...s, amount_paid: grandTotal }))}
                style={{ background: 'rgba(34,197,94,0.1)', color: '#22C55E', border: '1px solid rgba(34,197,94,0.3)', padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                className="hover:bg-green-500/20 transition-colors"
              >
                Pay Full Amount
              </button>
            </div>
            <input
              type="number" placeholder="0.00" value={settlement.amount_paid || ''} 
              onChange={e => setSettlement((s: any) => ({ ...s, amount_paid: Number(e.target.value) }))}
              style={{ ...IS, background: 'rgba(34,197,94,0.05)', borderColor: 'rgba(34,197,94,0.2)', fontSize: '24px', fontWeight: 800, color: '#fff', padding: '16px', textAlign: 'center', letterSpacing: '-0.02em' }}
              className="focus:border-green-500/50 transition-all"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'rgba(255,255,255,0.6)', marginBottom: '8px' }}>Payment Mode</label>
              <select
                value={settlement.payment_mode}
                onChange={e => setSettlement((s: any) => ({ ...s, payment_mode: e.target.value }))}
                style={{ ...IS, background: 'rgba(255,255,255,0.03)', appearance: 'auto' }}
                className="focus:border-blue-400/40 hover:border-white/15 transition-all"
              >
                <option value="Credit" style={{background: '#1F2937'}}>Credit (Unpaid)</option>
                <option value="Cash" style={{background: '#1F2937'}}>Cash</option>
                <option value="Bank Transfer" style={{background: '#1F2937'}}>Bank Transfer</option>
                <option value="UPI" style={{background: '#1F2937'}}>UPI</option>
                <option value="Cheque" style={{background: '#1F2937'}}>Cheque</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'rgba(255,255,255,0.6)', marginBottom: '8px' }}>Reference / UTR No.</label>
              <input
                type="text" placeholder="e.g. UPI Ref / Cheque No." value={settlement.reference || ''}
                onChange={e => setSettlement((s: any) => ({ ...s, reference: e.target.value }))} 
                style={{ ...IS, background: 'rgba(255,255,255,0.03)' }}
                className="focus:border-blue-400/40 hover:border-white/15 transition-all"
              />
            </div>
          </div>
        </div>
        
        {/* Footer */}
        <div style={{ padding: '16px 28px 24px', display: 'flex', justifyContent: 'flex-end', gap: '12px', background: 'rgba(255,255,255,0.02)', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          <button
            onClick={() => setOpen(false)}
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#9CA3AF', padding: '10px 24px', borderRadius: '10px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
            className="hover:text-white hover:bg-white/10 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={() => { setOpen(false); if (onSave) onSave(); }}
            style={{ background: 'linear-gradient(to right, #22C55E, #16A34A)', border: 'none', color: '#fff', padding: '10px 28px', borderRadius: '10px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 16px rgba(34,197,94,0.4)' }}
            className="hover:opacity-90 hover:scale-[1.02] active:scale-[0.97] transition-all"
          >
            Save Invoice
          </button>
        </div>

      </div>
    </div>
  );
}
