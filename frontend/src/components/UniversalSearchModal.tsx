"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Package,
  Truck,
  FolderOpen,
  Save,
  FileText,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchStore } from '../store/searchStore';
import { api } from '../api/client';
import { SmartPicker, SmartPickerItem } from './SmartPicker';
import { AccountForm } from './AccountForm';
import { ItemForm } from './ItemForm';

const FALLBACK_TEMPLATES = [
  {
    id: 'tpl-sample-1',
    name: 'Turnkey Commercial Solar & Surveillance Proposal',
    subject: 'Supply, Installation & Commissioning of 10kW Solar PV Plant & IP Surveillance System',
    salutation: 'Dear Sir/Madam',
    introduction: 'With reference to our recent discussion and detailed site survey, we are pleased to submit our comprehensive commercial offer for the turnkey implementation of high-efficiency solar and surveillance systems.',
    terms_conditions: 'Prices are subject to final site requirements.\nGST will be charged as applicable.\nEquipment warranty will be as per the manufacturer warranty terms.\nPayment: 80% advance against PI, 10% on material delivery, 10% after commissioning.',
    boq_items: [
      {
        item_id: 'sample-prod-4',
        product_name: '550W Tier-1 Monocrystalline Bifacial Solar Panel',
        description: 'ALMM approved, 144 half-cut cells, 21.8% efficiency, 25-year linear performance warranty.',
        scope_of_work: 'High-rise elevated anodized aluminum structure mounting, solar DC cabling (4 sq mm), and MC4 crimping with thermal testing.',
        quantity: 18,
        unit_price: 13200,
      },
      {
        item_id: 'sample-prod-3',
        product_name: '5kW Hybrid Solar Inverter with MPPT & Net Metering',
        description: 'Pure sine wave hybrid inverter, dual MPPT tracker, 98.2% peak efficiency, Wi-Fi telemetry module included.',
        scope_of_work: 'Wall mount bracket installation, AC/DC distribution box connection, surge arrester grounding, and discom net metering synchronization.',
        quantity: 2,
        unit_price: 58000,
      },
      {
        item_id: 'sample-prod-1',
        product_name: 'Hikvision 4K Ultra-HD Industrial Bullet IP Camera',
        description: '8MP 4K resolution, 30m IR night vision, IP67 weatherproof housing, PoE powered, built-in mic.',
        scope_of_work: 'Supply, conduit laying, cat6 termination, outdoor mounting, IP address configuration, NVR channel binding, and live mobile viewing setup.',
        quantity: 8,
        unit_price: 6800,
      },
      {
        item_id: 'sample-prod-2',
        product_name: '32-Channel 4K AI Network Video Recorder',
        description: 'Supports 32 IP cameras up to 12MP, 4 SATA interfaces, H.265+ compression, smart analytics and facial recognition.',
        scope_of_work: 'Rack mounting, dual 10TB HDD installation, RAID-1 configuration, motion detection scheduling, and automated cloud backup setup.',
        quantity: 1,
        unit_price: 34500,
      }
    ],
    _display_name: 'Turnkey Commercial Solar & Surveillance Proposal',
    _display_subtext: '4 BOQ items • Solar Panels, Hybrid Inverters & 4K AI CCTV',
  },
  {
    id: 'tpl-sample-2',
    name: 'Annual Maintenance Contract (AMC) Commercial Package',
    subject: 'Proposal for Comprehensive Annual Maintenance Contract (AMC) for Electronic Security & Solar Assets',
    salutation: 'Dear Sir/Madam',
    introduction: 'As part of our commitment to continuous operational uptime, we submit our comprehensive annual maintenance proposal for the upcoming fiscal cycle.',
    terms_conditions: 'Covers 4 scheduled quarterly preventive visits.\nGuaranteed 4-hour emergency response SLA.\nIncludes replacement of minor consumables.\nPayment: 100% advance or quarterly in equal installments.',
    boq_items: [
      {
        item_id: 'sample-prod-8',
        product_name: 'Comprehensive Annual Maintenance Contract (AMC)',
        description: 'Includes 4 scheduled preventative maintenance visits, 24/7 priority emergency escalation, and complete diagnostic report.',
        scope_of_work: 'Quarterly on-site preventive maintenance, 4-hour critical breakdown response, free replacement of consumable parts, and annual system health audit.',
        quantity: 1,
        unit_price: 45000,
      }
    ],
    _display_name: 'Annual Maintenance Contract (AMC) Commercial Package',
    _display_subtext: '1 BOQ item • Comprehensive 24/7 AMC with 4-hr SLA',
  },
  {
    id: 'tpl-sample-3',
    name: 'Enterprise Network & Access Control Infrastructure',
    subject: 'Quotation for Enterprise Gigabit PoE Infrastructure and Biometric Access Control',
    salutation: 'Dear Sir/Madam',
    introduction: 'We are delighted to present this commercial proposal detailing our tailored networking and physical access control solution designed for high corporate security.',
    terms_conditions: 'Delivery within 7 to 10 working days from purchase order confirmation.\nCertified Cat6 patch panels and cable racks included.\n1 Year on-site installation warranty.',
    boq_items: [
      {
        item_id: 'sample-prod-6',
        product_name: '24-Port Gigabit Managed L2+ PoE+ Switch (370W)',
        description: '24x 10/100/1000Mbps RJ45 ports with 802.3at PoE+, 4x 10G SFP+ uplink slots, internal 370W power budget.',
        scope_of_work: '19-inch server rack mounting, port VLAN segmentation, QoS traffic prioritizing, and patch cord labeling.',
        quantity: 2,
        unit_price: 24000,
      },
      {
        item_id: 'sample-prod-5',
        product_name: 'AI Face Recognition & RFID Access Control Terminal',
        description: '0.2s visible light face recognition, 10,000 face capacity, anti-spoofing algorithm, TCP/IP & Wi-Fi communication.',
        scope_of_work: 'Flush mount installation, magnetic lock integration, exit push switch wiring, and ERP payroll attendance sync setup.',
        quantity: 2,
        unit_price: 18500,
      }
    ],
    _display_name: 'Enterprise Network & Access Control Infrastructure',
    _display_subtext: '2 BOQ items • PoE Switch & AI Face Attendance Terminal',
  }
];

function extractArray(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

export function UniversalSearchModal() {
  const queryClient = useQueryClient();
  const { isOpen, type, onSelect, closeSearch } = useSearchStore();
  const [inputValue, setInputValue] = useState('');
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Quick Add Form state
  const [showQuickAddForm, setShowQuickAddForm] = useState(false);
  const [isSubmittingQuickAdd, setIsSubmittingQuickAdd] = useState(false);
  const [quickCustomer, setQuickCustomer] = useState({
    name: '',
    company: '',
    gstin: '',
    city: '',
    state_name: '',
    phone: '',
    address: '',
  });
  const [quickProduct, setQuickProduct] = useState({
    name: '',
    unit_price: '' as number | '',
    description: '',
    scope_of_work: '',
    gst_rate: 18,
  });
  const [quickTemplate, setQuickTemplate] = useState({
    name: '',
    subject: '',
    introduction: '',
    terms: '',
  });

  // Normalize search type cleanly
  const normalizedType = useMemo<
    'CUSTOMER' | 'PRODUCT' | 'VENDOR' | 'TEMPLATE' | 'SALES_ORDER' | 'PURCHASE_ORDER'
  >(() => {
    if (!type) return 'CUSTOMER';
    const t = String(type).toLowerCase();
    if (t === 'customer' || t === 'parties' || t === 'clients' || t === 'client') return 'CUSTOMER';
    if (t === 'product' || t === 'items' || t === 'products' || t === 'item') return 'PRODUCT';
    if (t === 'vendor' || t === 'vendors' || t === 'suppliers' || t === 'supplier') return 'VENDOR';
    if (t === 'template' || t === 'templates') return 'TEMPLATE';
    if (t === 'sales_order' || t === 'sales_orders') return 'SALES_ORDER';
    if (t === 'purchase_order' || t === 'purchase_orders') return 'PURCHASE_ORDER';
    return 'CUSTOMER';
  }, [type]);

  const loadFromDbAdapter = useCallback(async (): Promise<any[]> => {
    try {
      if (normalizedType === 'CUSTOMER') {
        const data = await api.getCustomers(500);
        return extractArray(data).map((item: any, idx: number) => {
          const name = item.legal_name || item.name || item.client_name || item.party_name || item.company || 'Unnamed Client';
          const company = item.trade_name || item.company || item.client_company || '';
          const city = item.city || '';
          const state = item.state || item.state_name || item.state_code || '';
          const location = [city, state].filter(Boolean).join(', ');
          const gstin = item.gstin || item.gst_no || '';
          const subtext = [location, gstin].filter(Boolean).join(' • ') || company || 'Customer';
          return {
            ...item,
            id: String(item.id || `cust-${idx}`),
            party_name: name,
            client_name: name,
            name,
            company,
            city,
            state_name: state,
            state_code: item.state_code || (gstin ? gstin.slice(0, 2) : ''),
            _display_name: company && company !== name ? `${name} (${company})` : name,
            _display_subtext: subtext,
          };
        });
      }
      if (normalizedType === 'VENDOR') {
        const data = await api.getVendors(500);
        return extractArray(data).map((item: any, idx: number) => {
          const name = item.legal_name || item.party_name || item.vendor_name || item.name || 'Unnamed Vendor';
          const city = item.city || '';
          const gstin = item.gstin || item.gst_no || '';
          const state = item.state || item.state_name || '';
          const location = [city, state].filter(Boolean).join(', ');
          const subtext = [location, gstin].filter(Boolean).join(' • ') || 'Vendor';
          return {
            ...item,
            id: String(item.id || `vend-${idx}`),
            party_name: name,
            vendor_name: name,
            name,
            gstin,
            city,
            state_name: state,
            state_code: item.state_code || (gstin ? gstin.slice(0, 2) : ''),
            _display_name: name,
            _display_subtext: subtext,
          };
        });
      }
      if (normalizedType === 'SALES_ORDER') {
        const data = await api.getSalesOrders();
        return extractArray(data).map((so: any, idx: number) => {
          const num = so.order_number || so.so_number || so.voucher_no || `SO-${idx + 1}`;
          const cust = so.customer_name || so.party_name || '';
          const total = Number(so.gross_total ?? so.total_amount ?? 0);
          return {
            ...so,
            id: String(so.id || num),
            _display_name: cust ? `${num} — ${cust}` : num,
            _display_subtext: [so.status || 'CONFIRMED', so.so_date || so.date || ''].filter(Boolean).join(' • '),
            _display_price: total,
          };
        });
      }
      if (normalizedType === 'PURCHASE_ORDER') {
        const data = await api.getPurchaseOrders();
        return extractArray(data).map((po: any, idx: number) => {
          const num = po.po_number || po.order_number || po.voucher_no || `PO-${idx + 1}`;
          const vendor = po.vendor_name || po.supplier_name || po.party_name || '';
          const total = Number(po.gross_total ?? po.total_amount ?? 0);
          return {
            ...po,
            id: String(po.id || num),
            _display_name: vendor ? `${num} — ${vendor}` : num,
            _display_subtext: [po.status || 'SUBMITTED', po.po_date || po.date || ''].filter(Boolean).join(' • '),
            _display_price: total,
          };
        });
      }
      if (normalizedType === 'TEMPLATE') {
        const data = await api.getQuotationTemplates().catch(() => []);
        const dbTemplates = extractArray(data).filter((tpl: any) => tpl && (tpl.name || tpl.subject || tpl.boq_items));
        return dbTemplates.length > 0 ? dbTemplates : FALLBACK_TEMPLATES;
      }
      // PRODUCT
      const data = await api.getItems(500);
      return extractArray(data).map((item: any, idx: number) => {
        const name = item.name || item.item_name || item.particulars || 'Unnamed Product';
        const price = Number(item.selling_price ?? item.sales_price ?? item.unit_price ?? item.price ?? item.default_unit_price ?? 0);
        const skuCode = item.sku || item.item_id || '';
        const category = item.item_type || item.category || '';
        const hsnCode = item.hsn_sac || item.hsn_code || item.hsn_sac_code || '';
        const hsn = hsnCode ? `HSN ${hsnCode}` : '';
        const descText =
          item.description ||
          item.default_description ||
          [item.description_line_1, item.description_line_2, item.description_line_3, item.description_line_4]
            .filter(Boolean)
            .join('\n');
        return {
          ...item,
          id: String(item.id || `prod-${idx}`),
          product_name: name,
          item_name: name,
          particulars: name,
          sku: skuCode,
          hsn_code: hsnCode,
          hsn_sac: hsnCode,
          unit_price: price,
          sales_price: price,
          selling_price: price,
          uom: item.unit || item.uom || 'NOS',
          unit: item.unit || item.uom || 'NOS',
          description: descText,
          scope_of_work: item.scope_of_work || '',
          _display_name: name,
          _display_subtext: [skuCode, category, hsn].filter(Boolean).join(' • ') || 'Product',
          _display_price: price,
        };
      });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to read records from database');
      return normalizedType === 'TEMPLATE' ? FALLBACK_TEMPLATES : [];
    }
  }, [normalizedType]);

  const { data: options = [], isFetching: loading } = useQuery({
    queryKey: ['universal-search-db', normalizedType, refreshNonce],
    enabled: Boolean(isOpen && type),
    refetchOnMount: 'always',
    queryFn: loadFromDbAdapter,
  });

  // Lock body scroll while modal is open
  useEffect(() => {
    if (!isOpen || !type) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen, type]);

  // Refresh live when catalog/parties change or window regains focus while open
  useEffect(() => {
    if (!isOpen) return;
    const triggerRefresh = () => {
      setRefreshNonce((n) => n + 1);
      queryClient.invalidateQueries({ queryKey: ['universal-search-db'] });
    };
    window.addEventListener('vyavastha-catalog-changed', triggerRefresh);
    window.addEventListener('vyavastha-parties-changed', triggerRefresh);
    window.addEventListener('focus', triggerRefresh);
    return () => {
      window.removeEventListener('vyavastha-catalog-changed', triggerRefresh);
      window.removeEventListener('vyavastha-parties-changed', triggerRefresh);
      window.removeEventListener('focus', triggerRefresh);
    };
  }, [isOpen, queryClient]);

  const handleClose = useCallback(() => {
    setShowQuickAddForm(false);
    setInputValue('');
    closeSearch();
  }, [closeSearch]);

  // Handle Quick Add Open
  const handleOpenQuickAdd = (prefillName?: string) => {
    const nameToUse = (typeof prefillName === 'string' ? prefillName : '').trim();
    setInputValue(nameToUse);
    if (normalizedType === 'CUSTOMER' || normalizedType === 'VENDOR') {
      setQuickCustomer({ name: nameToUse, company: '', gstin: '', city: '', state_name: '', phone: '', address: '' });
    } else if (normalizedType === 'PRODUCT') {
      setQuickProduct({ name: nameToUse, unit_price: '', description: '', scope_of_work: '', gst_rate: 18 });
    } else if (normalizedType === 'TEMPLATE') {
      setQuickTemplate({ name: nameToUse, subject: '', introduction: '', terms: '' });
    }
    setShowQuickAddForm(true);
  };

  // Close Quick Add form on Escape
  useEffect(() => {
    if (!showQuickAddForm) return;
    const handleFormKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowQuickAddForm(false);
      }
    };
    window.addEventListener('keydown', handleFormKeyDown);
    return () => window.removeEventListener('keydown', handleFormKeyDown);
  }, [showQuickAddForm]);

  // Filter dead helper leftovers — SmartPicker handles search, keyboard nav, and scroll cleanly
  const handleSelect = (option: any) => {
    setShowQuickAddForm(false);
    if (onSelect) onSelect(option);
    closeSearch();
  };

  // Submit Quick Add Template
  const handleSaveQuickTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    const tplName = quickTemplate.name.trim() || inputValue.trim();
    if (!tplName) {
      toast.error('Template name is required');
      return;
    }

    setIsSubmittingQuickAdd(true);
    const toastId = toast.loading('Creating template...');

    try {
      const payload = {
        name: tplName,
        subject: quickTemplate.subject.trim(),
        introduction: quickTemplate.introduction.trim(),
        terms_conditions: quickTemplate.terms.trim(),
        boq_items: [],
        extra_sections: [],
      };

      const res: any = await api.createQuotationTemplate(payload);
      toast.success(`Created template: ${tplName}`, { id: toastId });
      await queryClient.invalidateQueries({ queryKey: ['templates'] });
      setRefreshNonce((n) => n + 1);
      handleSelect(res || payload);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create template', { id: toastId });
    } finally {
      setIsSubmittingQuickAdd(false);
    }
  };

  const titleText =
    normalizedType === 'CUSTOMER'
      ? 'SEARCH CUSTOMERS'
      : normalizedType === 'VENDOR'
      ? 'SEARCH VENDORS'
      : normalizedType === 'TEMPLATE'
      ? 'SEARCH TEMPLATES'
      : normalizedType === 'SALES_ORDER'
      ? 'SEARCH SALES ORDERS'
      : normalizedType === 'PURCHASE_ORDER'
      ? 'SEARCH PURCHASE ORDERS'
      : 'SEARCH PRODUCTS';

  const entityLabel =
    normalizedType === 'CUSTOMER'
      ? 'Customer'
      : normalizedType === 'VENDOR'
      ? 'Vendor'
      : normalizedType === 'TEMPLATE'
      ? 'Template'
      : normalizedType === 'SALES_ORDER'
      ? 'Sales Order'
      : normalizedType === 'PURCHASE_ORDER'
      ? 'Purchase Order'
      : 'Product';

  const placeholderText =
    normalizedType === 'CUSTOMER'
      ? 'Type party name, GSTIN...'
      : normalizedType === 'VENDOR'
      ? 'Type vendor name, GSTIN...'
      : normalizedType === 'TEMPLATE'
      ? 'Type quotation template...'
      : normalizedType === 'SALES_ORDER'
      ? 'Type SO number or customer...'
      : normalizedType === 'PURCHASE_ORDER'
      ? 'Type PO number or vendor...'
      : 'Type product name, SKU, HSN...';

  const EntityIcon =
    normalizedType === 'CUSTOMER'
      ? Building2
      : normalizedType === 'VENDOR'
      ? Truck
      : normalizedType === 'TEMPLATE'
      ? FolderOpen
      : normalizedType === 'SALES_ORDER' || normalizedType === 'PURCHASE_ORDER'
      ? FileText
      : Package;

  const smartPickerItems: SmartPickerItem[] = useMemo(() => {
    return options.map(item => {
      let desc = '';
      if (normalizedType === 'CUSTOMER' || normalizedType === 'VENDOR') {
        const gstin = item.gstin || item.gst_no;
        const stateCode = item.state_code || '';
        if (gstin) {
          desc = gstin;
        } else if (stateCode) {
          desc = stateCode;
        } else {
          desc = 'No GSTIN';
        }
      } else if (normalizedType === 'PRODUCT') {
        const hsnCode = item.hsn_sac || item.hsn_code || item.hsn_sac_code;
        const parts = [
          item.sku || item.item_id || '',
          hsnCode ? `HSN ${hsnCode}` : '',
          item._display_price !== undefined ? `₹${Number(item._display_price).toLocaleString('en-IN')}` : '',
        ].filter(Boolean);
        desc = parts.join(' • ') || item.description || 'Standard Item';
      } else if (normalizedType === 'SALES_ORDER' || normalizedType === 'PURCHASE_ORDER') {
        desc = item._display_subtext || item.status || entityLabel;
      } else {
        desc = item.description || item.subject || 'Commercial Template';
      }

      const name = item._display_name || item.name || item.party_name || item.company || 'Unnamed';

      return {
        id: String(item.id),
        title: name,
        description: desc,
        meta: item._display_price !== undefined 
          ? `₹${Number(item._display_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` 
          : (item.gstin || item.gst_no || undefined),
        category: entityLabel,
        keywords: [
          name,
          item.party_name,
          item.product_name,
          item.item_id,
          item.sku,
          item.company,
          item.gst_no,
          item.gstin,
          item.city,
          item.hsn_sac,
          item.hsn_code,
          desc,
        ].filter(Boolean),
        raw: item,
      };
    });
  }, [options, entityLabel, normalizedType]);

  if (!isOpen) return null;

  const canQuickAdd = normalizedType === 'CUSTOMER' || normalizedType === 'VENDOR' || normalizedType === 'PRODUCT' || normalizedType === 'TEMPLATE';

  if (!showQuickAddForm) {
    return (
      <SmartPicker
        isOpen={isOpen}
        onClose={handleClose}
        mode="modal"
        selection="single"
        title={titleText}
        placeholder={placeholderText}
        source={smartPickerItems}
        isLoading={loading}
        refreshKey={refreshNonce}
        recentsKey={`universal_${normalizedType.toLowerCase()}`}
        createAction={canQuickAdd ? {
          label: 'Create New',
          onClick: (q) => handleOpenQuickAdd(q),
        } : undefined}
        emptyAction={canQuickAdd ? {
          label: `Create New ${entityLabel}`,
          onClick: (q) => handleOpenQuickAdd(q),
        } : undefined}
        onSelect={(item) => handleSelect(item.raw || item)}
      />
    );
  }

  if (normalizedType === 'CUSTOMER' || normalizedType === 'VENDOR') {
    return createPortal(
      <div
        className="fixed inset-0 w-screen h-screen z-[99999] bg-[#0B0B12]/95 backdrop-blur-2xl flex flex-col p-4 sm:p-8 overflow-y-auto animate-in fade-in duration-150"
      >
        <div className="w-full max-w-[1600px] mx-auto py-2">
          <AccountForm
            initialName={quickCustomer.name || inputValue.trim()}
            initialPartyType={normalizedType === 'VENDOR' ? 'Supplier' : 'Customer'}
            onSuccess={(created) => {
              const party = {
                ...created,
                id: String(created?.id || 'custom'),
                name: created?.legal_name || created?.name || created?.party_name || quickCustomer.name || inputValue.trim(),
                party_name: created?.legal_name || created?.name || created?.party_name || quickCustomer.name || inputValue.trim(),
                company: created?.trade_name || created?.company || quickCustomer.company,
                city: created?.city || quickCustomer.city,
                state_name: created?.state || created?.state_name,
                state_code: created?.state_code,
                _display_name: (created?.trade_name || created?.company || quickCustomer.company)
                  ? `${created?.legal_name || created?.name || created?.party_name || inputValue.trim()} (${created?.trade_name || created?.company || quickCustomer.company})`
                  : (created?.legal_name || created?.name || created?.party_name || inputValue.trim()),
              };
              setRefreshNonce((n) => n + 1);
              handleSelect(party);
              setShowQuickAddForm(false);
            }}
            onCancel={() => setShowQuickAddForm(false)}
          />
        </div>
      </div>,
      document.body
    );
  }

  if (normalizedType === 'PRODUCT') {
    return createPortal(
      <div
        className="fixed inset-0 w-screen h-screen z-[99999] bg-[#0B0B12]/95 backdrop-blur-2xl flex flex-col p-4 sm:p-8 overflow-y-auto animate-in fade-in duration-150"
      >
        <div className="w-full max-w-[1600px] mx-auto py-2">
          <ItemForm
            initialName={quickProduct.name || inputValue.trim()}
            onSuccess={(created) => {
              const unitPrice = Number(created?.selling_price ?? created?.sales_price ?? created?.unit_price) || 0;
              const prodName = created?.name || created?.item_name || quickProduct.name || inputValue.trim();
              const prod = {
                ...created,
                id: String(created?.id || 'custom'),
                product_name: prodName,
                item_name: prodName,
                particulars: prodName,
                hsn_code: created?.hsn_sac || created?.hsn_sac_code,
                unit_price: unitPrice,
                sales_price: unitPrice,
                selling_price: unitPrice,
                scope_of_work: created?.scope_of_work || created?.description,
                description: created?.description || created?.default_description || created?.description_line_1,
                _display_name: prodName,
                _display_price: unitPrice,
              };
              setRefreshNonce((n) => n + 1);
              handleSelect(prod);
              setShowQuickAddForm(false);
            }}
            onCancel={() => setShowQuickAddForm(false)}
          />
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 w-screen h-screen z-[99999] bg-[#0B0B12]/80 backdrop-blur-2xl flex items-start sm:items-center justify-center p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-150"
      onClick={e => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#15151F] border border-white/[0.08] shadow-2xl overflow-hidden flex flex-col max-h-[88vh] sm:max-h-[82vh] text-[#EEEEF0] p-6 animate-in fade-in zoom-in-95 duration-150">
        {/* Quick Add Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#4F8EF7]/15 border border-[#4F8EF7]/30 flex items-center justify-center text-[#4F8EF7]">
              <EntityIcon size={20} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#EEEEF0] tracking-wide uppercase">
                Create New {entityLabel}
              </h3>
              <p className="text-xs text-[#7B7B8E] font-medium">Quick master registry entry</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowQuickAddForm(false)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#F0544F]/30 bg-[#F0544F]/15 hover:bg-[#F0544F]/25 text-[#F0544F] text-xs font-semibold tracking-wider transition-all duration-150 cursor-pointer active:scale-95 shadow-sm"
          >
            <span className="text-[11px] font-mono text-[#F0544F]">ESC</span>
            <span className="text-[#F0544F] font-bold text-xs">✕</span>
          </button>
        </div>

        {/* Quick Add Form Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-none [&::-webkit-scrollbar]:hidden border-0">
          <form onSubmit={handleSaveQuickTemplate} className="space-y-2.5 max-w-2xl border-0">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-white/60 block mb-1">
                Template Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={quickTemplate.name}
                onChange={e => setQuickTemplate(t => ({ ...t, name: e.target.value }))}
                placeholder="e.g. Standard Solar Turnkey Proposal"
                className="w-full h-10 px-3 rounded-xl bg-white/[0.06] text-sm text-white font-medium focus:bg-white/[0.09] focus:ring-2 focus:ring-[#4F8EF7]/40 outline-none transition-colors border-0"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-white/60 block mb-1">Subject</label>
              <input
                type="text"
                value={quickTemplate.subject}
                onChange={e => setQuickTemplate(t => ({ ...t, subject: e.target.value }))}
                placeholder="Proposal subject..."
                className="w-full h-10 px-3 rounded-xl bg-white/[0.06] text-sm text-white font-medium focus:bg-white/[0.09] focus:ring-2 focus:ring-[#4F8EF7]/40 outline-none transition-colors border-0"
              />
            </div>

            <div className="flex items-center justify-end pt-3">
              <button
                type="submit"
                disabled={isSubmittingQuickAdd}
                className="h-10 px-6 rounded-xl border border-emerald-500/60 bg-emerald-950/50 hover:bg-emerald-900/70 text-emerald-300 hover:text-white font-bold text-xs sm:text-sm transition-all duration-150 flex items-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:shadow-[0_0_30px_rgba(16,185,129,0.5)] active:scale-95 disabled:opacity-50"
              >
                <Save size={15} />
                <span>{isSubmittingQuickAdd ? 'Saving...' : 'Save & Load'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
}
