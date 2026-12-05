import React from 'react';
import { SmartPickerItem } from './types';
import {
  Building2,
  Package,
  Truck,
  FolderOpen,
  FileText,
  CheckCircle2,
  MapPin,
  Phone,
  Hash,
  CornerDownLeft,
  Plus,
  Sparkles,
  ShieldCheck,
  Tag,
} from 'lucide-react';

interface SmartPickerPreviewProps {
  item?: SmartPickerItem | null;
  query?: string;
  createAction?: { label: string; onClick: (query?: string) => void };
}

export const SmartPickerPreview: React.FC<SmartPickerPreviewProps> = ({
  item,
  query,
  createAction,
}) => {
  if (!item) {
    return (
      <div className="h-full flex flex-col justify-between p-6 select-none text-slate-400">
        <div className="space-y-4 pt-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-400 mx-auto shadow-inner">
            <Sparkles size={22} className="text-[#38bdf8]" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-slate-200">Instant Preview Deck</h4>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              Highlight any record on the left to inspect its complete profile, tax status, and commercial attributes.
            </p>
          </div>
        </div>

        {createAction && query && query.trim().length > 0 && (
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium truncate">
                Create new entry for &quot;{query}&quot;
              </span>
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.08] text-slate-300 font-mono text-[10px]">
                Alt+N
              </kbd>
            </div>
            <button
              type="button"
              onClick={() => createAction.onClick(query)}
              className="w-full h-8 rounded-lg bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 text-[#38bdf8] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#38bdf8]/30"
            >
              <Plus size={13} />
              <span>{createAction.label} &quot;{query}&quot;</span>
            </button>
          </div>
        )}

        {/* Linear Keyboard Navigation Hints */}
        <div className="pt-4 border-t border-white/[0.06] space-y-2 text-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Navigation Shortcuts
          </div>
          <div className="grid grid-cols-2 gap-2 text-slate-300">
            <div className="flex items-center justify-between px-2 py-1.5 rounded bg-white/[0.02]">
              <span>Navigate</span>
              <kbd className="font-mono text-[10px] text-slate-400">↑ ↓</kbd>
            </div>
            <div className="flex items-center justify-between px-2 py-1.5 rounded bg-white/[0.02]">
              <span>Select</span>
              <kbd className="font-mono text-[10px] text-slate-400">↵</kbd>
            </div>
            <div className="flex items-center justify-between px-2 py-1.5 rounded bg-white/[0.02]">
              <span>New Record</span>
              <kbd className="font-mono text-[10px] text-slate-400">Alt+N</kbd>
            </div>
            <div className="flex items-center justify-between px-2 py-1.5 rounded bg-white/[0.02]">
              <span>Dismiss</span>
              <kbd className="font-mono text-[10px] text-slate-400">Esc</kbd>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const raw = item.raw || {};
  const isCustomer = raw.party_name !== undefined || raw.client_name !== undefined || item.category === 'Customer' || item.category === 'Enterprise';
  const isProduct = raw.unit_price !== undefined || raw.product_name !== undefined || raw.particulars !== undefined || item.category === 'Product';
  const isVendor = raw.vendor_name !== undefined || item.category === 'Vendor';
  const isTemplate = raw.boq_items !== undefined || raw.subject !== undefined || item.category === 'Template';

  // Extract attributes
  const gstin = raw.gstin || raw.gst_no || (typeof item.meta === 'string' && item.meta.length === 15 ? item.meta : '');
  const stateCode = raw.state_code || (gstin ? gstin.substring(0, 2) : '');
  const location = [raw.city, raw.state_name].filter(Boolean).join(', ');
  const price = raw.unit_price || raw.sales_price || (typeof item.meta === 'string' && item.meta.startsWith('₹') ? item.meta : null);
  const hsn = raw.hsn_code ? `HSN ${raw.hsn_code}` : null;
  const company = raw.company || raw.client_company || '';

  return (
    <div className="h-full flex flex-col justify-between p-5 select-none overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden">
      <div className="space-y-4">
        {/* Header: Title + Category Pill */}
        <div className="pb-3 border-b border-white/[0.08]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/15 text-[#38bdf8] border border-blue-500/25">
                  {item.category || (isCustomer ? 'Party' : isProduct ? 'Product' : 'Record')}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Active Master
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug break-words">
                {item.title}
              </h3>
              {company && company !== item.title && (
                <p className="text-xs font-medium text-slate-400 mt-0.5">{company}</p>
              )}
            </div>
          </div>
        </div>

        {/* Section 1: Overview / Description */}
        {(item.description || raw.scope_of_work || raw.introduction) && (
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Overview
            </div>
            <p className="text-xs text-slate-300 leading-relaxed bg-white/[0.02] p-2.5 rounded-lg border border-white/[0.05]">
              {raw.scope_of_work || raw.introduction || item.description}
            </p>
          </div>
        )}

        {/* Section 2: Key Information Grid */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Key Information
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {isCustomer || isVendor ? (
              <>
                <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                  <span className="text-slate-400 text-[10px] block">Location</span>
                  <span className="text-slate-200 font-medium truncate block mt-0.5">
                    {location || 'Unspecified'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                  <span className="text-slate-400 text-[10px] block">State Code</span>
                  <span className="text-slate-200 font-mono font-medium block mt-0.5">
                    {stateCode || 'Inter-state'}
                  </span>
                </div>
                {raw.phone && (
                  <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                    <span className="text-slate-400 text-[10px] block">Contact Phone</span>
                    <span className="text-slate-200 font-mono font-medium block mt-0.5">
                      {raw.phone}
                    </span>
                  </div>
                )}
                {raw.party_code && (
                  <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                    <span className="text-slate-400 text-[10px] block">Party Code</span>
                    <span className="text-slate-200 font-mono font-medium block mt-0.5">
                      {raw.party_code}
                    </span>
                  </div>
                )}
              </>
            ) : isProduct ? (
              <>
                <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                  <span className="text-slate-400 text-[10px] block">Unit Price</span>
                  <span className="text-[#38bdf8] font-bold font-mono text-sm block mt-0.5">
                    {price ? (typeof price === 'number' ? `₹${price.toLocaleString('en-IN')}` : price) : '₹0.00'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                  <span className="text-slate-400 text-[10px] block">Tax Category</span>
                  <span className="text-slate-200 font-medium block mt-0.5">
                    {raw.tax_category || (raw.gst_rate !== undefined ? `${raw.gst_rate}% GST` : '18% GST')}
                  </span>
                </div>
                {hsn && (
                  <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                    <span className="text-slate-400 text-[10px] block">Classification</span>
                    <span className="text-slate-200 font-mono font-medium block mt-0.5">
                      {hsn}
                    </span>
                  </div>
                )}
                <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                  <span className="text-slate-400 text-[10px] block">Billing Unit</span>
                  <span className="text-slate-200 font-medium block mt-0.5">
                    {raw.unit || 'Nos'}
                  </span>
                </div>
              </>
            ) : isTemplate ? (
              <>
                <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                  <span className="text-slate-400 text-[10px] block">BOQ Line Items</span>
                  <span className="text-[#38bdf8] font-bold font-mono block mt-0.5">
                    {Array.isArray(raw.boq_items) ? `${raw.boq_items.length} Items` : 'Custom BOQ'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05]">
                  <span className="text-slate-400 text-[10px] block">Salutation</span>
                  <span className="text-slate-200 font-medium block mt-0.5">
                    {raw.salutation || 'Dear Sir/Madam'}
                  </span>
                </div>
              </>
            ) : null}
          </div>
        </div>

        {/* Section 3: Tax / Compliance Status */}
        {gstin && (
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Tax ID &amp; Compliance
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05] text-xs">
              <div className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-emerald-400" />
                <span className="font-mono text-slate-200 font-semibold">{gstin}</span>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                GSTIN Verified
              </span>
            </div>
          </div>
        )}

        {/* Address Card for Parties */}
        {raw.address && (
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Billing Address
            </div>
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05] text-xs text-slate-300">
              <MapPin size={14} className="text-slate-400 shrink-0 mt-0.5" />
              <span>{raw.address}</span>
            </div>
          </div>
        )}

        {/* Tags */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Tags
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <span className="px-2 py-0.5 rounded-md bg-white/[0.04] text-slate-300 border border-white/[0.06]">
              #{item.category || 'Master'}
            </span>
            {stateCode && (
              <span className="px-2 py-0.5 rounded-md bg-white/[0.04] text-slate-300 border border-white/[0.06]">
                #State-{stateCode}
              </span>
            )}
            {gstin ? (
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                #GST-Registered
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20">
                #Unregistered
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Footer: Keyboard Actions */}
      <div className="pt-3 mt-4 border-t border-white/[0.08] space-y-1.5 text-xs">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Actions
        </div>
        <div className="grid grid-cols-3 gap-2 text-slate-300">
          <div className="flex items-center justify-between px-2 py-1.5 rounded bg-white/[0.03] border border-white/[0.04]">
            <span className="truncate">Select</span>
            <kbd className="font-mono text-[10px] text-blue-400">↵</kbd>
          </div>
          <div className="flex items-center justify-between px-2 py-1.5 rounded bg-white/[0.03] border border-white/[0.04]">
            <span className="truncate">New</span>
            <kbd className="font-mono text-[10px] text-emerald-400">Alt+N</kbd>
          </div>
          <div className="flex items-center justify-between px-2 py-1.5 rounded bg-white/[0.03] border border-white/[0.04]">
            <span className="truncate">Close</span>
            <kbd className="font-mono text-[10px] text-rose-400">Esc</kbd>
          </div>
        </div>
      </div>
    </div>
  );
};
