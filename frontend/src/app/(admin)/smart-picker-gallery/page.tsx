"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';

import React, { useState, useRef } from 'react';
import {
  SmartPicker,
  SmartPickerItem,
  SmartPickerSkeleton,
} from '@/components/SmartPicker';
import {
  Search,
  Building2,
  Package,
  Layers,
  Sparkles,
  Command,
  Smartphone,
  Tablet,
  Monitor,
  Maximize,
  Sliders,
  Check,
} from 'lucide-react';
import toast from 'react-hot-toast';

const SAMPLE_CUSTOMERS: SmartPickerItem[] = [
  {
    id: 'cust-1',
    title: 'Tata Projects Ltd',
    description: 'EPC Division • 27AAACT2727Q1ZW • Mumbai, Maharashtra',
    category: 'Enterprise',
    meta: '27AAACT2727Q1ZW',
    icon: <Building2 size={18} className="text-[#4F8EF7]" />,
    keywords: ['tata', 'projects', 'mumbai', 'epc'],
  },
  {
    id: 'cust-2',
    title: 'Larsen & Toubro Heavy Civil',
    description: 'Infrastructure Wing • 27AABCL1234F1Z5 • Powai, Mumbai',
    category: 'Enterprise',
    meta: '27AABCL1234F1Z5',
    icon: <Building2 size={18} className="text-[#4F8EF7]" />,
    keywords: ['l&t', 'larsen', 'toubro', 'civil'],
  },
  {
    id: 'cust-3',
    title: 'Reliance Industries Hazira',
    description: 'Manufacturing Unit • 24AAACR1234F1ZT • Surat, Gujarat',
    category: 'Manufacturing',
    meta: '24AAACR1234F1ZT',
    icon: <Building2 size={18} className="text-[#4F8EF7]" />,
    keywords: ['reliance', 'surat', 'gujarat'],
  },
  {
    id: 'cust-4',
    title: 'Infosys BPM Technologies',
    description: 'Corporate Campus • 29AAACI4325E1ZT • Bengaluru, Karnataka',
    category: 'IT & Software',
    meta: '29AAACI4325E1ZT',
    icon: <Building2 size={18} className="text-[#4F8EF7]" />,
    keywords: ['infosys', 'bengaluru', 'it'],
  },
  {
    id: 'cust-5',
    title: 'Adani Green Energy Ltd',
    description: 'Renewable Power Division • 24AAACA2804M1ZW • Ahmedabad, Gujarat',
    category: 'Renewables',
    meta: '24AAACA2804M1ZW',
    icon: <Building2 size={18} className="text-[#4F8EF7]" />,
    keywords: ['adani', 'solar', 'green', 'energy'],
  },
];

const SAMPLE_PRODUCTS: SmartPickerItem[] = [
  {
    id: 'prod-1',
    title: 'Vyavastha 4K Ultra-HD Bullet IP Camera',
    description: '8MP 30m IR, IP67 weatherproof housing, PoE powered, built-in mic',
    category: 'Surveillance',
    meta: '₹6,800.00',
    icon: <Package size={18} className="text-[#4F8EF7]" />,
    keywords: ['cctv', 'vyavastha', 'camera', '4k', 'ip'],
  },
  {
    id: 'prod-2',
    title: '32-Channel 4K AI Network Video Recorder',
    description: 'Supports 32 IP cameras up to 12MP, 4 SATA, H.265+ compression',
    category: 'Surveillance',
    meta: '₹34,500.00',
    icon: <Package size={18} className="text-[#4F8EF7]" />,
    keywords: ['nvr', 'recorder', '32ch'],
  },
  {
    id: 'prod-3',
    title: '5kW Hybrid Solar Inverter with MPPT',
    description: 'Pure sine wave, 48V battery bank compatible, dual MPPT tracker',
    category: 'Solar Energy',
    meta: '₹58,000.00',
    icon: <Package size={18} className="text-[#4F8EF7]" />,
    keywords: ['solar', 'inverter', '5kw', 'hybrid'],
  },
  {
    id: 'prod-4',
    title: '550W Monocrystalline PERC Solar Panel',
    description: 'Tier-1 bifacial photovoltaic module, 21.4% efficiency, 25yr warranty',
    category: 'Solar Energy',
    meta: '₹14,500.00',
    icon: <Package size={18} className="text-[#4F8EF7]" />,
    keywords: ['solar', 'panel', '550w', 'perc'],
  },
];

export default function SmartPickerGalleryPage() {
  const [activeModal, setActiveModal] = useState<
    'customer' | 'product_multi' | 'popover' | null
  >(null);
  const [selectedCustomer, setSelectedCustomer] = useState<SmartPickerItem | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<SmartPickerItem[]>([]);
  const [activeBreakpoint, setActiveBreakpoint] = useState<
    '360' | '768' | '1024' | '1440' | 'full'
  >('full');

  const popoverAnchorRef = useRef<HTMLButtonElement>(null);
  const [popoverAnchorEl, setPopoverAnchorEl] = useState<HTMLElement | null>(null);
  const [popoverValue, setPopoverValue] = useState('Standard Supply & Commissioning Proposal');

  return (
    <div className="min-h-screen bg-[#060911] text-white p-4 sm:p-8 space-y-8">
      {/* Header */}
      <div className="w-full space-y-2 border-b border-white/[0.08] pb-6">
        <div className="flex justify-end">
          <FormRatingBadge context="smart-picker" />
        </div>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#4F8EF7]/15 flex items-center justify-center text-[#4F8EF7]">
            <Sparkles size={20} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              SmartPicker Component System Gallery
            </h1>
            <p className="text-sm text-white/50">
              Universal Specification A7: One component, identical architecture, zero borders, fluid responsive layout.
            </p>
          </div>
        </div>

        {/* Breakpoint Simulation Bar */}
        <div className="flex items-center gap-2 pt-4 flex-wrap">
          <span className="text-xs font-bold text-white/40 uppercase tracking-wider mr-2">
            Simulate Width:
          </span>
          {[
            { label: '360px (Phone)', val: '360', icon: Smartphone },
            { label: '768px (Tablet)', val: '768', icon: Tablet },
            { label: '1024px (Laptop)', val: '1024', icon: Monitor },
            { label: '1440px (Desktop)', val: '1440', icon: Monitor },
            { label: 'Full Viewport', val: 'full', icon: Maximize },
          ].map((b) => {
            const Icon = b.icon;
            const isActive = activeBreakpoint === b.val;
            return (
              <button
                key={b.val}
                type="button"
                onClick={() => setActiveBreakpoint(b.val as any)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border-0 ${
                  isActive
                    ? 'bg-[#4F8EF7] text-white shadow-sm'
                    : 'bg-white/[0.05] text-white/60 hover:text-white hover:bg-white/[0.1]'
                }`}
              >
                <Icon size={13} />
                <span>{b.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Showcase Grid */}
      <div
        className="mx-auto transition-all"
        style={{
          maxWidth:
            activeBreakpoint === '360'
              ? '360px'
              : activeBreakpoint === '768'
              ? '768px'
              : activeBreakpoint === '1024'
              ? '1024px'
              : activeBreakpoint === '1440'
              ? '1440px'
              : '1152px',
        }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Modal Mode (Single Select - Customer) */}
          <div className="p-6 rounded-2xl bg-[#0D121F] border border-white/[0.06] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">1. Modal Mode (Single-Select)</h3>
                <p className="text-xs text-white/50">Paletted modal with fuzzy search & recents</p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#4F8EF7]/15 text-[#4F8EF7]">
                mode=&quot;modal&quot;
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white/[0.03] space-y-2">
              <span className="text-xs text-white/40 uppercase tracking-wider block">Selected Customer</span>
              <div className="text-sm font-semibold text-white">
                {selectedCustomer ? selectedCustomer.title : 'None Selected'}
              </div>
              {selectedCustomer?.description && (
                <div className="text-xs text-white/50">{selectedCustomer.description}</div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveModal('customer')}
              className="w-full h-11 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer border-0 shadow-md"
            >
              <Search size={15} />
              <span>Open Customer SmartPicker</span>
            </button>
          </div>

          {/* Card 2: Modal Mode (Multi Select - Products) */}
          <div className="p-6 rounded-2xl bg-[#0D121F] border border-white/[0.06] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">2. Multi-Select Mode</h3>
                <p className="text-xs text-white/50">Checkboxes, range selection (Shift+Click) &amp; Done</p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                selection=&quot;multi&quot;
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white/[0.03] space-y-2">
              <span className="text-xs text-white/40 uppercase tracking-wider block">
                Selected Products ({selectedProducts.length})
              </span>
              <div className="text-sm font-semibold text-white">
                {selectedProducts.length > 0
                  ? selectedProducts.map((p) => p.title).join(', ')
                  : 'No items selected'}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal('product_multi')}
              className="w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer border-0 shadow-md"
            >
              <Package size={15} />
              <span>Open Multi-Select SmartPicker</span>
            </button>
          </div>

          {/* Card 3: Popover Mode (Subject Standard) */}
          <div className="p-6 rounded-2xl bg-[#0D121F] border border-white/[0.06] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">3. Popover / Field Anchor Mode</h3>
                <p className="text-xs text-white/50">Directly anchored to field input</p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/15 text-purple-400">
                mode=&quot;popover&quot;
              </span>
            </div>

            <button
              ref={popoverAnchorRef}
              type="button"
              onClick={(e) => {
                setPopoverAnchorEl(popoverAnchorRef.current ?? e.currentTarget);
                setActiveModal('popover');
              }}
              className="w-full h-12 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] text-sm text-left font-medium text-white flex items-center justify-between cursor-pointer border-0 transition-colors"
            >
              <span className="truncate">{popoverValue}</span>
              <Sliders size={15} className="text-[#4F8EF7] shrink-0" />
            </button>
          </div>

          {/* Card 4: Loading Skeleton State Demonstration */}
          <div className="p-6 rounded-2xl bg-[#0D121F] border border-white/[0.06] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">4. Zero-Flicker Skeleton State</h3>
                <p className="text-xs text-white/50">Sleek pulse skeleton replacing spinners</p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-400">
                loading=true
              </span>
            </div>

            <div className="rounded-xl overflow-hidden bg-black/40 p-2 border-0">
              <SmartPickerSkeleton count={3} />
            </div>
          </div>
        </div>

        {/* Card 5: Embedded Inline Mode Demonstration */}
        <div className="mt-8 p-6 rounded-2xl bg-[#0D121F] border border-white/[0.06] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">5. Embedded Inline Mode</h3>
              <p className="text-xs text-white/50">SmartPicker rendered directly inside page content</p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-400">
              mode=&quot;inline&quot;
            </span>
          </div>

          <div className="rounded-2xl overflow-hidden bg-[#0A0E1A] p-2 border-0">
            <SmartPicker
              isOpen={true}
              onClose={() => {}}
              mode="inline"
              selection="single"
              title="Inline Document Browser"
              placeholder="Filter standards in page..."
              source={SAMPLE_PRODUCTS}
              onSelect={(item) => toast.success(`Selected inline: ${item.title}`)}
            />
          </div>
        </div>
      </div>

      {/* Render Active Modals */}
      <SmartPicker
        isOpen={activeModal === 'customer'}
        onClose={() => setActiveModal(null)}
        mode="modal"
        selection="single"
        title="Select Customer Account"
        icon={<Building2 size={18} />}
        placeholder="Search customers by name, city, or GSTIN..."
        source={SAMPLE_CUSTOMERS}
        recentsKey="gallery_customers"
        allowCustom={true}
        emptyAction={{
          label: '+ Create Customer',
          onClick: (q) => toast.success(`Create customer: ${q}`),
        }}
        onSelect={(item) => {
          setSelectedCustomer(item);
          toast.success(`Selected: ${item.title}`);
        }}
      />

      <SmartPicker
        isOpen={activeModal === 'product_multi'}
        onClose={() => setActiveModal(null)}
        mode="modal"
        selection="multi"
        title="Select Commercial Products"
        icon={<Package size={18} />}
        placeholder="Search products by title, category, or code..."
        source={SAMPLE_PRODUCTS}
        selectedIds={selectedProducts.map((p) => p.id)}
        onMultiSelect={(items) => {
          setSelectedProducts(items);
        }}
      />

      <SmartPicker
        isOpen={activeModal === 'popover'}
        onClose={() => setActiveModal(null)}
        mode="popover"
        selection="single"
        title="Select Quotation Subject"
        placeholder="Type or pick standard subject..."
        source={[
          { id: 's1', title: 'Supply & Installation of Solar Turnkey System' },
          { id: 's2', title: 'Turnkey CCTV Surveillance & Video Analytics Setup' },
          { id: 's3', title: 'Commercial Fire Alarm & Public Address System' },
          { id: 's4', title: 'Networking, Fiber Laying & Server Rack Infrastructure' },
        ]}
        anchorEl={popoverAnchorEl}
        allowCustom={true}
        onCustomAdd={(text) => {
          setPopoverValue(text);
          toast.success(`Applied custom subject: ${text}`);
        }}
        onSelect={(item) => {
          setPopoverValue(item.title);
          toast.success(`Applied: ${item.title}`);
        }}
      />
    </div>
  );
}
