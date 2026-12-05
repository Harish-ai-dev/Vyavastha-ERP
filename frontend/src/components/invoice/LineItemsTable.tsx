import React, { useState } from 'react';
import { Trash2, Plus, Edit2, Copy, X, FileText } from 'lucide-react';

interface LineItem {
  id: string;
  product_name: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  uom: string;
}

interface LineItemsTableProps {
  lines: LineItem[];
  setLines: React.Dispatch<React.SetStateAction<LineItem[]>>;
  openSearch: (type: string, cb: (opt: any) => void) => void;
  calcLine: (line: LineItem) => number;
  subtotal: number;
  transport: { charges: number };
  adjustment: { amount: number; reason: string };
  taxableAmt: number;
  isLocal: boolean;
  gstRate: number;
  totalTax: number;
  grandTotal: number;
  setAdjustmentOpen: (open: boolean) => void;
  setTransportOpen: (open: boolean) => void;
}

const IS: React.CSSProperties = {
  width: '100%',
  padding: '10px 14px',
  borderRadius: '8px',
  fontSize: '13px',
  outline: 'none',
  boxSizing: 'border-box',
};

const fmt = (n: number) =>
  '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ── Description Popup ── */
function DescriptionPopup({
  line,
  onSave,
  onClose,
}: {
  line: LineItem;
  onSave: (desc: string) => void;
  onClose: () => void;
}) {
  const parts = (line.description || '').split('\n');
  const [lines_, setLines_] = useState<string[]>([
    parts[0] || '',
    parts[1] || '',
    parts[2] || '',
    parts[3] || '',
  ]);

  const set = (i: number, val: string) =>
    setLines_(prev => prev.map((v, idx) => (idx === i ? val : v)));

  const handleSave = () => {
    onSave(lines_.map(s => s.trim()).filter(Boolean).join('\n'));
    onClose();
  };

  // Close on Escape, Save on Ctrl+Enter
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleSave();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [lines_]);

  const placeholders = [
    'Main description — what this item is…',
    'Additional detail or spec…',
    'Further notes or inclusions…',
    'Any extra remarks or exclusions…',
  ];

  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-[9999] flex items-center justify-center p-4 sm:p-6"
    >
      <div className="bg-card border border-border rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden animate-fade-in">

        {/* Top bar */}
        <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <FileText size={18} />
            </div>
            <div>
              <div className="text-sm font-bold text-foreground">Item Description</div>
              <div className="text-xs text-primary font-medium mt-0.5">
                {line.product_name || 'No product selected'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-border bg-muted/30 text-muted-foreground hover:text-foreground transition-all cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Lines */}
        <div className="p-6 flex flex-col gap-3">
          {lines_.map((val, i) => (
            <div key={i} className="flex items-center gap-3">
              {/* Line number badge */}
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                val ? 'bg-primary/15 text-primary border border-primary/30' : 'bg-muted text-muted-foreground border border-border'
              }`}>
                {i + 1}
              </div>
              <div className="flex-1 relative">
                <input
                  type="text"
                  value={val}
                  onChange={e => set(i, e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && i < 3) {
                      e.preventDefault();
                      const nextInput = document.getElementById(`desc-line-${i + 1}`);
                      if (nextInput) (nextInput as HTMLInputElement).focus();
                    }
                  }}
                  id={`desc-line-${i}`}
                  placeholder={placeholders[i]}
                  autoFocus={i === 0}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-card text-foreground text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
                {val && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground font-mono pointer-events-none">
                    {val.length}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-muted/20 border-t border-border flex items-center justify-between">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <kbd className="bg-muted border border-border rounded px-1.5 py-0.5 text-[10px] font-mono">Enter</kbd>
              next line
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="bg-muted border border-border rounded px-1.5 py-0.5 text-[10px] font-mono">Ctrl+↵</kbd>
              save
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted border border-border transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-all cursor-pointer shadow-sm"
            >
              Save Description
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

export const LineItemsTable = React.memo(function LineItemsTable({
  lines, setLines, openSearch, calcLine,
  subtotal, transport, adjustment, taxableAmt,
  isLocal, gstRate, totalTax, grandTotal, setAdjustmentOpen, setTransportOpen
}: LineItemsTableProps) {
  const [descPopup, setDescPopup] = useState<number | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);


  const updateLine = (i: number, field: keyof LineItem, val: any) =>
    setLines(prev => prev.map((l, idx) => idx === i ? { ...l, [field]: val } : l));

  const removeLine = (i: number) =>
    setLines(prev => prev.filter((_, idx) => idx !== i));

  const dupLine = (i: number) =>
    setLines(prev => {
      const next = [...prev];
      next.splice(i + 1, 0, { ...next[i], id: Date.now().toString() });
      return next;
    });

  const addLine = () =>
    setLines(prev => [...prev, { id: Date.now().toString(), product_name: '', description: '', quantity: 1, unit_price: 0, discount_percent: 0, uom: 'NOS' }]);

  const inputCellCls = "w-full px-3 py-2 rounded-lg border border-white/[0.08] bg-[#1E1E2A] text-white placeholder:text-white/40 text-xs outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 transition-all font-medium";

  return (
    <div className="bg-[#15151F] rounded-2xl border border-white/[0.08] shadow-sm overflow-hidden">

      {/* Description popup */}
      {descPopup !== null && lines[descPopup] && (
        <DescriptionPopup
          line={lines[descPopup]}
          onSave={desc => updateLine(descPopup, 'description', desc)}
          onClose={() => setDescPopup(null)}
        />
      )}

      {/* Header */}
      <div className="px-5 py-3.5 flex justify-between items-center border-b border-white/[0.08] bg-[#101018]">
        <h3 className="text-sm font-bold text-white tracking-tight m-0">Line Items</h3>
        <button
          type="button"
          onClick={addLine}
          className="bg-primary/20 text-primary hover:bg-primary/30 border border-primary/30 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus size={14} /> Add Row
        </button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[#101018] border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-wider text-white/50">
              {[
                { label: '#',                 w: '44px',  align: 'center' },
                { label: 'Product / Service', w: '32%',   align: 'left'   },
                { label: 'Description',       w: 'auto',  align: 'left'   },
                { label: 'Qty',               w: '90px',  align: 'right'  },
                { label: 'UOM',               w: '60px',  align: 'center' },
                { label: 'Rate (₹)',          w: '120px', align: 'right'  },
                { label: 'Amount (₹)',        w: '130px', align: 'right'  },
                { label: '',                  w: '60px',  align: 'center' },
              ].map((col, i) => (
                <th
                  key={i}
                  className={`px-4 py-3 text-white/50 text-[11px] font-semibold uppercase tracking-wider text-${col.align}`}
                  style={{ width: col.w }}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((line, i) => (
              <tr key={line.id} className="border-b border-white/[0.05] hover:bg-white/[0.02] transition-colors group">

                {/* # */}
                <td className="px-4 py-2.5 text-white/40 text-xs text-center font-mono">{i + 1}</td>

                {/* Product — clickable div */}
                <td className="px-3 py-2">
                  <div
                    onClick={() => openSearch('PRODUCT', (opt: any) => {
                      setLines(prev => {
                        const next = prev.map((l, idx) => idx === i
                          ? { ...l, product_name: opt._display_name, unit_price: opt._display_price || 0, uom: opt.uom || 'NOS' }
                          : l
                        );
                        if (i === prev.length - 1) next.push({ id: Date.now().toString(), product_name: '', description: '', quantity: 1, unit_price: 0, discount_percent: 0, uom: 'NOS' });
                        return next;
                      });
                    })}
                    className={`${inputCellCls} cursor-pointer hover:border-primary truncate`}
                  >
                    {line.product_name ? (
                      <span className="font-semibold text-white">{line.product_name}</span>
                    ) : (
                      <span className="text-white/40">Select Product...</span>
                    )}
                  </div>
                </td>

                {/* Description — click to open popup */}
                <td className="px-3 py-2">
                  <div
                    onClick={() => setDescPopup(i)}
                    className={`${inputCellCls} cursor-pointer hover:border-primary min-h-[38px] whitespace-pre-line line-clamp-1`}
                  >
                    {line.description ? (
                      <span className="text-white">{line.description}</span>
                    ) : (
                      <span className="text-white/40">Add details…</span>
                    )}
                  </div>
                </td>

                {/* Qty */}
                <td className="px-3 py-2">
                  <input
                    type="number" min={1} value={line.quantity}
                    onChange={e => updateLine(i, 'quantity', Number(e.target.value))}
                    className={`${inputCellCls} text-right font-mono`}
                  />
                </td>

                {/* UOM */}
                <td className="px-3 py-2 text-center text-xs text-white/50 font-mono">{line.uom}</td>

                {/* Rate */}
                <td className="px-3 py-2">
                  <input
                    type="number" min={0} step="0.01" value={line.unit_price}
                    onChange={e => updateLine(i, 'unit_price', Number(e.target.value))}
                    className={`${inputCellCls} text-right font-mono`}
                  />
                </td>

                {/* Amount */}
                <td className="px-4 py-2 text-right text-xs font-bold text-white font-mono">
                  {calcLine(line).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>

                {/* Actions */}
                <td className="px-3 py-2 text-center">
                  <div className="flex gap-1 justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => dupLine(i)}
                      title="Duplicate"
                      className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                    >
                      <Copy size={13} />
                    </button>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLine(i)}
                        title="Remove"
                        className="p-1 rounded text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </td>

              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Tax Summary */}
      <div className="p-6 border-t border-white/[0.08] flex justify-end bg-[#15151F]">
        <div className="w-full max-w-sm flex flex-col gap-2">

          <div className="flex justify-between items-center text-sm py-1">
            <span className="text-white/50 font-medium">Subtotal</span>
            <span className="text-white font-semibold font-mono">{fmt(subtotal)}</span>
          </div>

          <div className="h-px bg-white/[0.08] my-1" />

          <div className="flex justify-between items-center text-sm py-1 font-semibold">
            <span className="text-white">Taxable Amount</span>
            <span className="text-white font-mono">{fmt(taxableAmt)}</span>
          </div>

          {gstRate > 0 && (
            isLocal ? (
              <>
                <div className="flex justify-between items-center text-sm py-1 text-white/50">
                  <span>CGST @ {gstRate / 2}%</span>
                  <span className="text-white font-mono font-medium">{fmt(totalTax / 2)}</span>
                </div>
                <div className="flex justify-between items-center text-sm py-1 text-white/50">
                  <span>SGST @ {gstRate / 2}%</span>
                  <span className="text-white font-mono font-medium">{fmt(totalTax / 2)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between items-center text-sm py-1 text-white/50">
                <span>IGST @ {gstRate}%</span>
                <span className="text-white font-mono font-medium">{fmt(totalTax)}</span>
              </div>
            )
          )}

          {transport.charges > 0 && (
            <div className="flex justify-between items-center text-sm py-1 text-white/50">
              <span>Transport &amp; Logistics</span>
              <span onClick={() => setTransportOpen(true)} className="text-white cursor-pointer flex items-center gap-1 hover:text-[#4F8EF7] transition-colors font-mono">
                {fmt(transport.charges)} <Edit2 size={12} className="text-white/40" />
              </span>
            </div>
          )}

          {adjustment.amount !== 0 && (
            <div className="flex justify-between items-center text-sm py-1 text-white/50">
              <span>Adjustment</span>
              <span onClick={() => setAdjustmentOpen(true)} className={`cursor-pointer flex items-center gap-1 hover:text-[#4F8EF7] transition-colors font-mono ${adjustment.amount < 0 ? 'text-rose-400' : 'text-white'}`}>
                {adjustment.amount < 0 ? '-' : ''}₹{Math.abs(adjustment.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} <Edit2 size={12} className="text-white/40" />
              </span>
            </div>
          )}

          {(transport.charges === 0 || adjustment.amount === 0) && (
            <div className="flex justify-end mt-1 relative">
              <button
                type="button"
                onClick={() => setShowAddMenu(!showAddMenu)}
                className="text-xs text-white/50 hover:text-white border border-dashed border-white/[0.15] px-3 py-1 rounded-md flex items-center gap-1 hover:bg-white/[0.04] transition-colors cursor-pointer"
              >
                <Plus size={12} /> Add Extra Charge
              </button>
              
              {showAddMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowAddMenu(false)} />
                  <div className="absolute right-0 top-full mt-1 bg-[#1E1E2A] border border-white/[0.08] rounded-xl p-1.5 z-50 flex flex-col gap-1 min-w-[160px] shadow-xl">
                    {transport.charges === 0 && (
                      <button
                        type="button"
                        onClick={() => { setTransportOpen(true); setShowAddMenu(false); }}
                        className="text-left px-3 py-2 text-xs text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                      >
                        Transport &amp; Logistics
                      </button>
                    )}
                    {adjustment.amount === 0 && (
                      <button
                        type="button"
                        onClick={() => { setAdjustmentOpen(true); setShowAddMenu(false); }}
                        className="text-left px-3 py-2 text-xs text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                      >
                        Adjustment
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          <div className="h-px bg-white/[0.08] my-2" />

          <div className="flex justify-between items-center pt-1">
            <span className="text-base font-bold text-white">Total Amount</span>
            <span className="text-2xl font-black text-[#4F8EF7] tracking-tight font-mono">{fmt(grandTotal)}</span>
          </div>

        </div>
      </div>

    </div>
  );
});
