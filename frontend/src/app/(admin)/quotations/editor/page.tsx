"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';

import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Printer,
  X,
  Maximize2,
  FolderOpen,
  Calendar,
  Building2,
  CheckCircle2,
  ChevronDown,
  Layers,
  ShieldCheck,
  Sparkles,
  Command,
  FileText,
  List,
  ListOrdered,
  AlignLeft,
  MoveUp,
  MoveDown,
  Eye,
  CornerDownLeft,
  Minus,
  ChevronRight,
  Check,
  RotateCcw,
  Type,
  Copy,
  Search,
  Mail,
  BookOpen,
  MapPin,
  Clock,
  Package,
  BookmarkPlus,
  Tag,
  GripVertical,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { api } from '../../../../api/client';
import { useSearchStore } from '../../../../store/searchStore';
import UniversalPrintModal from '../../../../components/UniversalPrintModal';
import { SmartPicker } from '../../../../components/SmartPicker';
import { SparkleButton } from '@/components/nomo-ai/SparkleButton';
import { useAutoDraft } from '@/hooks/useAutoDraft';
import { DraftRestoreBanner } from '@/components/common/DraftRestoreBanner';

interface BOQLineItem {
  id: string;
  item_id?: string;
  product_name: string;
  description: string;
  scope_of_work: string;
  quantity: number | '';
  unit_price: number | '';
}

interface CustomSection {
  id: string;
  title: string;
  content: string;
}

type DescriptionMode = 'bullets' | 'numbered' | 'hyphen' | 'arrow' | 'check' | 'plain';
type DescriptionEditorTab = 'structured' | 'freeform';
type QuotationStandardScope = 'subject' | 'salutation' | 'introduction';

interface StandardItem {
  id: string;
  title: string;
  category?: string;
  subtitle?: string;
}

const DEFAULT_TERMS = `Prices are subject to final site requirements.
GST will be charged as applicable.
Additional work or material outside the quoted scope will be charged separately.
Installation and commissioning will be carried out as per the approved scope.
Equipment warranty will be as per the manufacturer's warranty terms.
Payment: 80% advance, 10% on delivery, 10% after completion.`;

const DEFAULT_CUSTOM_SECTIONS: CustomSection[] = [
  {
    id: 'sec-1',
    title: 'Why Choose Us',
    content: `- Over a decade of proven industry experience\n- Dedicated 24/7 technical support team\n- Transparent pricing model with no hidden fees\n- Scalable solutions built on modern tech stacks`,
  },
  {
    id: 'sec-2',
    title: 'Benefits',
    content: `- Streamlined operations and increased efficiency\n- Secure and compliant data architecture\n- Seamless integration with existing tools\n- Future-proof design ensuring long-term ROI`,
  },
  {
    id: 'sec-3',
    title: 'Project Points',
    content: '',
  },
];

const STANDARD_SUBJECTS_LIST: StandardItem[] = [
  { id: 'sub-1', title: 'Quotation for Implementation of ERP System', category: 'Enterprise Software', subtitle: 'Cloud ERP deployment, database migration, and staff training' },
  { id: 'sub-2', title: 'Supply & Installation of IP CCTV Surveillance System', category: 'Security & Surveillance', subtitle: 'High-definition IP cameras, NVR storage, cabling, and monitoring' },
  { id: 'sub-3', title: 'Supply & Installation of 3kW Hybrid Solar System with Subsidy', category: 'Renewable Energy', subtitle: 'Tier-1 solar modules, hybrid inverter, mounting, and net metering' },
  { id: 'sub-4', title: 'Proposal for Annual Maintenance Contract (AMC)', category: 'Maintenance & Service', subtitle: 'Quarterly preventive maintenance and priority breakdown support' },
  { id: 'sub-5', title: 'Quotation for Supply of IT Hardware & Networking', category: 'IT Hardware', subtitle: 'Commercial desktop workstations, managed switches, and Wi-Fi 6 APs' },
  { id: 'sub-6', title: 'Commercial Proposal for Engineering & Consultancy Services', category: 'Consulting', subtitle: 'Technical advisory, site surveys, and feasibility reports' },
  { id: 'sub-7', title: 'Quotation for Facility Access Control & Biometric Attendance', category: 'Access Control', subtitle: 'Biometric terminals, RFID locks, and payroll integration' },
  { id: 'sub-8', title: 'Commercial Proposal for Electrical Substation & LT Panels', category: 'Electrical', subtitle: 'Fabrication of main LT switchboards, bus ducts, and protection relays' },
  { id: 'sub-9', title: 'Proposal for Turnkey Fire Fighting & Alarm Detection System', category: 'Safety & Protection', subtitle: 'Smoke detectors, sprinkler piping, alarm panel, and fire officer sign-off' },
  { id: 'sub-10', title: 'Quotation for Structured LAN Cabling & Optical Fiber Backbone', category: 'Networking', subtitle: 'Cat6 UTP cabling, 24-port patch panels, fiber termination, and OTDR testing' },
];

const STANDARD_SALUTATIONS_LIST: StandardItem[] = [
  { id: 'sal-1', title: 'Dear Sir/Madam', category: 'Standard Commercial', subtitle: 'Recommended standard for corporate and commercial proposals' },
  { id: 'sal-2', title: 'Dear Sir', category: 'Formal', subtitle: 'Standard address for male executive or department head' },
  { id: 'sal-3', title: 'Dear Ma\'am', category: 'Formal', subtitle: 'Standard address for female executive or director' },
  { id: 'sal-4', title: 'Respected Sir', category: 'Institutional / Govt', subtitle: 'Traditional respectful salutation for institutional proposals' },
  { id: 'sal-5', title: 'To Whomsoever It May Concern', category: 'Open Proposal', subtitle: 'Suitable for general tender bids and open quotations' },
  { id: 'sal-6', title: 'Dear Team', category: 'Collaborative', subtitle: 'Ideal for tech startups and agency partnerships' },
  { id: 'sal-7', title: 'Dear Management Committee', category: 'Housing & Institutions', subtitle: 'Suitable for RWA, residential societies, and board proposals' },
  { id: 'sal-8', title: 'Dear Purchase Committee', category: 'Corporate Tender', subtitle: 'Standard for procurement and purchase review committees' },
];

const STANDARD_INTROS_LIST: StandardItem[] = [
  { id: 'intro-1', title: 'Discussion Reference & Offer', category: 'Standard Follow-up', subtitle: 'With reference to our recent discussion, we are pleased to submit the following commercial offer for your kind review.' },
  { id: 'intro-2', title: 'Customer Interest Appreciation', category: 'General Offer', subtitle: 'Thank you for your interest in our products and services. Please find our most competitive commercial offer detailed below.' },
  { id: 'intro-3', title: 'Tailored Solution Presentation', category: 'Enterprise Pitch', subtitle: 'We are delighted to present this commercial proposal detailing our tailored solution designed to meet your technical and operational requirements.' },
  { id: 'intro-4', title: 'Technical Compliance Submission', category: 'Government & Tender', subtitle: 'We are a certified engineering solutions provider pleased to submit our formal commercial offer with guaranteed quality and technical compliance.' },
  { id: 'intro-5', title: 'Turnkey Feasibility Proposal', category: 'Turnkey Projects', subtitle: 'Further to our site survey and feasibility assessment, we submit herewith our comprehensive turnkey execution proposal and BOQ.' },
  { id: 'intro-6', title: 'Annual Maintenance Renewal', category: 'AMC & Services', subtitle: 'As part of our commitment to continuous operational uptime, we submit our comprehensive annual maintenance proposal for the upcoming fiscal cycle.' },
];

const fmtAmt = (v: number) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function amountInWords(num: number): string {
  if (!num || num <= 0) return 'Rupees Zero Only';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const numToWords = (n: number): string => {
    let str = '';
    if (n > 99) {
      str += `${ones[Math.floor(n / 100)]} Hundred `;
      n %= 100;
    }
    if (n > 19) {
      str += `${tens[Math.floor(n / 10)]} `;
      n %= 10;
    }
    if (n > 0) {
      str += `${ones[n]} `;
    }
    return str.trim();
  };

  const intPart = Math.floor(num);
  const paise = Math.round((num - intPart) * 100);

  const crore = Math.floor(intPart / 10000000);
  let remainder = intPart % 10000000;
  const lakh = Math.floor(remainder / 100000);
  remainder %= 100000;
  const thousand = Math.floor(remainder / 1000);
  const hundred = remainder % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${numToWords(crore)} Crore`);
  if (lakh) parts.push(`${numToWords(lakh)} Lakh`);
  if (thousand) parts.push(`${numToWords(thousand)} Thousand`);
  if (hundred) parts.push(numToWords(hundred));

  let res = 'Rupees ' + parts.join(' ').trim();
  if (paise > 0) res += ` and ${numToWords(paise)} Paise`;
  return `${res} Only`;
}

function QuotationEditorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const quoteId = searchParams?.get('id') || undefined;
  const isEdit = !!quoteId;
  const { openSearch } = useSearchStore();

  // Form State
  const [form, setForm] = useState({
    ref_no: '',
    customer_id: '',
    customer_name: '',
    customer_company: '',
    customer_gstin: '',
    customer_address: '',
    customer_city: '',
    customer_state_name: '',
    customer_state_code: '',
    date: new Date().toISOString().split('T')[0],
    valid_until: (() => {
      const d = new Date();
      d.setDate(d.getDate() + 7);
      return d.toISOString().split('T')[0];
    })(),
    subject: '',
    salutation: 'Dear Sir/Madam',
    introduction: '',
    product_scope_of_work: '',
    custom_scope_of_work: '',
    terms_conditions: DEFAULT_TERMS,
    tax_rate: 18,
    discount: 0,
    status: 'DRAFT',
  });

  const [lines, setLines] = useState<BOQLineItem[]>([
    {
      id: 'line-1',
      item_id: 'custom',
      product_name: '',
      description: '',
      scope_of_work: '',
      quantity: 1,
      unit_price: '',
    },
  ]);

  const [customSections, setCustomSections] = useState<CustomSection[]>(DEFAULT_CUSTOM_SECTIONS);
  
  const draftState = useMemo(() => ({ form, lines, customSections }), [form, lines, customSections]);
  const isDirty = useMemo(() => Boolean(form.customer_name || lines.some(l => l.product_name || l.description)), [form.customer_name, lines]);

  const {
    hasDraft,
    draftTimestamp,
    lastAutoSaved,
    restoreDraft,
    discardDraft,
    clearDraftOnSave,
  } = useAutoDraft({
    key: 'quotation',
    currentState: draftState,
    isEdit: Boolean(isEdit && quoteId),
    isDirty,
    onRestore: (draft: any) => {
      if (draft?.form) setForm(draft.form);
      if (draft?.lines?.length) setLines(draft.lines);
      if (draft?.customSections?.length) setCustomSections(draft.customSections);
      toast.success('Unsaved quotation draft restored!', { icon: '📋' });
    },
  });
  
  // Edit Description Modal State
  const [editingScopeIndex, setEditingScopeIndex] = useState<number | null>(null);
  const [descMode, setDescMode] = useState<DescriptionMode>('bullets');
  const [descTab, setDescTab] = useState<DescriptionEditorTab>('structured');
  const [descLines, setDescLines] = useState<string[]>(['', '', '', '']);
  const [freeformText, setFreeformText] = useState<string>('');
  const [descItemName, setDescItemName] = useState<string>('');
  const lineInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Drag-and-drop state for reordering BOQ line items
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Modals & Popovers
  const [isSaving, setIsSaving] = useState(false);
  const [savedQuoteId, setSavedQuoteId] = useState<string | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isSaveTemplateModalOpen, setIsSaveTemplateModalOpen] = useState(false);
  const [templateNameInput, setTemplateNameInput] = useState('');

  // Save current quotation configuration as a reusable Preset Template
  const handleSaveTemplatePreset = async () => {
    if (!templateNameInput.trim()) {
      toast.error('Please enter a template preset name');
      return;
    }
    const toastId = toast.loading('Saving template preset...');
    try {
      const validLines = lines.filter(l => (l.product_name && l.product_name.trim() !== '') || (l.description && l.description.trim() !== ''));
      const cleanedLines = validLines.map(l => ({
        item_id: l.item_id || 'custom',
        product_name: l.product_name || '',
        description: l.description || '',
        scope_of_work: l.scope_of_work || '',
        quantity: Number(l.quantity || 1),
        unit_price: Number(l.unit_price || 0),
      }));
      const extraSectionsList = customSections.map((s, idx) => ({
        type: `section_${idx}`,
        title: s.title,
        content: s.content
      }));

      const payload = {
        name: templateNameInput.trim(),
        salutation: form.salutation,
        subject: form.subject,
        introduction: form.introduction,
        product_scope_of_work: form.product_scope_of_work,
        custom_scope_of_work: form.custom_scope_of_work,
        terms_conditions: form.terms_conditions,
        boq_items: cleanedLines,
        extra_sections: extraSectionsList
      };

      await api.createQuotationTemplate(payload);
      toast.success('Template preset saved successfully!', { id: toastId });
      setIsSaveTemplateModalOpen(false);
      setTemplateNameInput('');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save template preset', { id: toastId });
    }
  };

  // Load Pre-saved Commercial Template using Universal Smart Search
  const handleOpenLoadTemplate = () => {
    openSearch('TEMPLATE', (tpl: any) => {
      setForm(prev => ({
        ...prev,
        subject: tpl.subject || prev.subject,
        salutation: tpl.salutation || prev.salutation,
        introduction: tpl.introduction || prev.introduction,
        terms_conditions: tpl.terms_conditions || prev.terms_conditions,
      }));
      if (tpl.boq_items && Array.isArray(tpl.boq_items) && tpl.boq_items.length > 0) {
        setLines(tpl.boq_items.map((item: any, idx: number) => ({
          id: `line-tpl-${idx}`,
          item_id: item.item_id || 'custom',
          product_name: item.description || item.particulars || 'Product',
          description: item.description || '',
          scope_of_work: item.scope_of_work || '',
          quantity: item.quantity ?? 1,
          unit_price: item.unit_price ?? '',
        })));
      }
      if (tpl.extra_sections && Array.isArray(tpl.extra_sections) && tpl.extra_sections.length > 0) {
        setCustomSections(tpl.extra_sections.map((s: any, idx: number) => ({
          id: `sec-tpl-${idx}`,
          title: s.title || `Section ${idx + 1}`,
          content: s.content || '',
        })));
      }
      toast.success(`Loaded template: ${tpl.name}`);
    });
  };

  // Quotation Specific Standards Modal State (Subject, Salutation, Intro)
  const [quotationStandardScope, setQuotationStandardScope] = useState<QuotationStandardScope | null>(null);
  const [standardSearchQuery, setStandardSearchQuery] = useState('');
  const [standardActiveIdx, setStandardActiveIdx] = useState(0);
  const standardInputRef = useRef<HTMLInputElement>(null);

  // Initialize or Load Quotation
  useEffect(() => {
    if (isEdit && quoteId) {
      api.getQuotation(quoteId)
        .then((data: any) => {
          setSavedQuoteId(String(data.id || quoteId));
          setForm(f => ({
            ...f,
            ref_no: data.ref_no || data.quote_number || '',
            customer_id: data.client_id || data.customer_id || '',
            customer_name: data.client_name || data.customer_name || '',
            customer_address: data.client_address || '',
            customer_city: data.client_city || '',
            customer_state_name: data.client_state_name || '',
            customer_state_code: data.client_state_code || '',
            customer_gstin: data.client_gst_no || data.customer_gstin || '',
            date: data.quote_date ? data.quote_date.split('T')[0] : f.date,
            valid_until: data.valid_until ? data.valid_until.split('T')[0] : f.valid_until,
            subject: data.subject || '',
            salutation: data.salutation || 'Dear Sir/Madam',
            introduction: data.introduction || '',
            product_scope_of_work: data.scope_of_work || data.product_scope_of_work || '',
            custom_scope_of_work: data.custom_scope_of_work || '',
            tax_rate: data.gst_rate || data.tax_rate || 18,
            discount: data.discount || 0,
            terms_conditions: data.terms_conditions || '',
          }));
          if (data.items && Array.isArray(data.items)) {
            setLines(data.items.map((i: any) => ({
              item_id: i.id || 'custom',
              product_name: i.particulars || i.product_name || '',
              description: i.description || '',
              scope_of_work: i.scope_of_work || '',
              quantity: i.qty || i.quantity || 1,
              unit_price: i.unit_price || 0,
            })));
          }
        })
        .catch(() => {
          toast.error('Failed to load quotation data');
        });
    } else {
      api.get<{ ref_no: string }>('/quotes/next-ref')
        .then(res => {
          if (res?.ref_no) {
            setForm(f => ({ ...f, ref_no: res.ref_no }));
          }
        })
        .catch(() => {
          setForm(f => ({ ...f, ref_no: `QT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}` }));
        });
    }
  }, [isEdit, quoteId]);

  // Auto-focus standard input whenever Standards Modal opens
  useEffect(() => {
    if (quotationStandardScope !== null) {
      const timer = setTimeout(() => {
        standardInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [quotationStandardScope]);

  // Auto-generate scope of work from BOQ lines
  useEffect(() => {
    const scopes = lines
      .map(l => l.scope_of_work?.trim())
      .filter(Boolean);
    if (scopes.length > 0) {
      const combined = scopes.map((s, idx) => `${idx + 1}. ${s}`).join('\n\n');
      setForm(f => ({ ...f, product_scope_of_work: combined }));
    } else {
      setForm(f => ({ ...f, product_scope_of_work: '' }));
    }
  }, [lines]);

  // Commercial Math Calculations
  const subtotal = useMemo(() => {
    return lines.reduce((acc, l) => {
      const q = typeof l.quantity === 'number' ? l.quantity : 0;
      const p = typeof l.unit_price === 'number' ? l.unit_price : 0;
      return acc + (q * p);
    }, 0);
  }, [lines]);

  const taxAmount = useMemo(() => {
    return (subtotal * (Number(form.tax_rate) || 0)) / 100;
  }, [subtotal, form.tax_rate]);

  const totalAmount = useMemo(() => {
    return Math.round(subtotal + taxAmount);
  }, [subtotal, taxAmount]);

  // Server-Authoritative Tax Preview State
  const [serverTaxSummary, setServerTaxSummary] = useState<{
    total_taxable: number;
    total_cgst: number;
    total_sgst: number;
    total_igst: number;
    total_tax: number;
    grand_total: number;
    round_off: number;
    formatted_grand_total?: string;
    amount_in_words?: string;
    is_intra_state?: boolean;
  } | null>(null);

  // Debounced server-authoritative tax calculation
  useEffect(() => {
    const validItems = lines
      .filter(l => (typeof l.quantity === 'number' ? l.quantity : Number(l.quantity) || 0) > 0)
      .map(l => ({
        rate: typeof l.unit_price === 'number' ? l.unit_price : Number(l.unit_price) || 0,
        unit_price: typeof l.unit_price === 'number' ? l.unit_price : Number(l.unit_price) || 0,
        quantity: typeof l.quantity === 'number' ? l.quantity : Number(l.quantity) || 1,
        qty: typeof l.quantity === 'number' ? l.quantity : Number(l.quantity) || 1,
        discount: 0,
        gst_rate: Number(form.tax_rate) || 18,
      }));

    if (validItems.length === 0) {
      setServerTaxSummary(null);
      return;
    }

    const timer = setTimeout(() => {
      api.computeTaxPreview(
        validItems,
        form.customer_state_code || form.customer_state_name || undefined,
        form.customer_gstin || undefined
      )
        .then(res => {
          if (res && res.grand_total !== undefined) {
            setServerTaxSummary({
              total_taxable: Number(res.total_taxable),
              total_cgst: Number(res.total_cgst),
              total_sgst: Number(res.total_sgst),
              total_igst: Number(res.total_igst),
              total_tax: Number(res.total_tax),
              grand_total: Number(res.grand_total),
              round_off: Number(res.round_off || 0),
              formatted_grand_total: res.formatted_grand_total,
              amount_in_words: res.amount_in_words,
              is_intra_state: res.is_intra_state,
            });
          }
        })
        .catch(() => {
          // Keep offline client estimation as fallback
        });
    }, 250);

    return () => clearTimeout(timer);
  }, [lines, form.tax_rate, form.customer_state_code, form.customer_state_name, form.customer_gstin]);

  // Line Item Handlers
  const handleAddLine = () => {
    const newLine: BOQLineItem = {
      id: `line-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      item_id: 'custom',
      product_name: '',
      description: '',
      scope_of_work: '',
      quantity: 1,
      unit_price: '',
    };
    setLines(prev => [...prev, newLine]);
  };

  const handleRemoveLine = (idx: number) => {
    if (lines.length <= 1) {
      toast.error('Quotation must contain at least one line item');
      return;
    }
    setLines(prev => prev.filter((_, i) => i !== idx));
  };

  // COMMON SMART SEARCH: Dedicated Customer Search (Full Width/Height via UniversalSearchModal)
  const handleOpenCustomerSearch = () => {
    openSearch('CUSTOMER', (party: any) => {
      let stateCode = party.state_code || '';
      const gstin = party.gstin || party.gst_no || '';
      if (!stateCode && gstin && gstin.length >= 2) {
        stateCode = gstin.substring(0, 2);
      }
      setForm(prev => ({
        ...prev,
        customer_id: party.id && party.id !== 'custom' ? String(party.id) : '',
        customer_name: party.name || party.client_name || party.party_name || party.company || '',
        customer_company: party.company || party.client_company || '',
        customer_gstin: gstin,
        customer_address: party.address || party.client_address || '',
        customer_city: party.city || party.client_city || '',
        customer_state_name: party.state_name || party.client_state_name || '',
        customer_state_code: stateCode,
      }));
      toast.success(`Selected customer: ${party.name || party.party_name || party.company || 'Customer'}`);
    });
  };

  // COMMON SMART SEARCH: Dedicated Product Search (Full Width/Height via UniversalSearchModal)
  const handleOpenProductSearch = (lineIndex: number) => {
    openSearch('PRODUCT', (prod: any) => {
      const pName = prod._display_name || prod.item_name || prod.particulars || prod.name || '';
      const updated = [...lines];
      const targetIdx = lineIndex >= 0 && lineIndex < updated.length ? lineIndex : updated.length - 1;

      updated[targetIdx].item_id = prod.id && prod.id !== 'custom' ? String(prod.id) : 'custom';
      updated[targetIdx].product_name = pName;
      updated[targetIdx].description = prod.default_description || prod.description || pName;
      updated[targetIdx].scope_of_work = prod.scope_of_work || '';
      updated[targetIdx].unit_price = Number(prod._display_price || prod.sales_price || prod.unit_price || 0);

      // Auto append a new empty line if selecting on the last row
      if (targetIdx === updated.length - 1) {
        updated.push({
          id: `line-${Date.now()}`,
          item_id: 'custom',
          product_name: '',
          description: '',
          scope_of_work: '',
          quantity: 1,
          unit_price: '',
        });
      }
      setLines(updated);
      toast.success(`Selected product: ${pName}`);
    });
  };

  // QUOTATION SPECIFIC STANDARDS SEARCH (Subject, Salutation, Intro)
  const openStandardsModal = (scope: QuotationStandardScope) => {
    setQuotationStandardScope(scope);
    setStandardSearchQuery('');
    setStandardActiveIdx(0);
  };

  const filteredStandardItems = useMemo(() => {
    if (!quotationStandardScope) return [];
    const q = standardSearchQuery.toLowerCase().trim();

    let list: StandardItem[] = [];
    if (quotationStandardScope === 'subject') list = STANDARD_SUBJECTS_LIST;
    else if (quotationStandardScope === 'salutation') list = STANDARD_SALUTATIONS_LIST;
    else if (quotationStandardScope === 'introduction') list = STANDARD_INTROS_LIST;

    if (!q) return list;
    return list.filter(item =>
      item.title.toLowerCase().includes(q) ||
      (item.category && item.category.toLowerCase().includes(q)) ||
      (item.subtitle && item.subtitle.toLowerCase().includes(q))
    );
  }, [quotationStandardScope, standardSearchQuery]);

  const handleApplyCustomStandard = () => {
    const val = standardSearchQuery.trim();
    if (!val || !quotationStandardScope) return;

    if (quotationStandardScope === 'subject') {
      setForm(prev => ({ ...prev, subject: val }));
      toast.success(`Applied subject: ${val}`);
    } else if (quotationStandardScope === 'salutation') {
      setForm(prev => ({ ...prev, salutation: val }));
      toast.success(`Applied salutation: ${val}`);
    } else if (quotationStandardScope === 'introduction') {
      setForm(prev => ({ ...prev, introduction: val }));
      toast.success('Applied custom introduction');
    }

    setQuotationStandardScope(null);
  };

  const handleSelectStandardItem = (item: StandardItem) => {
    if (!quotationStandardScope) return;

    if (quotationStandardScope === 'subject') {
      setForm(prev => ({ ...prev, subject: item.title }));
      toast.success(`Applied subject: ${item.title}`);
    } else if (quotationStandardScope === 'salutation') {
      setForm(prev => ({ ...prev, salutation: item.title }));
      toast.success(`Applied salutation: ${item.title}`);
    } else if (quotationStandardScope === 'introduction') {
      setForm(prev => ({ ...prev, introduction: item.subtitle || item.title }));
      toast.success('Applied introduction');
    }

    setQuotationStandardScope(null);
  };

  const handleStandardsModalKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setQuotationStandardScope(null);
      return;
    }

    const hasCustom = standardSearchQuery.trim().length > 0;
    const totalCount = (hasCustom ? 1 : 0) + filteredStandardItems.length;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalCount > 0) {
        const nextIdx = (standardActiveIdx + 1) % totalCount;
        setStandardActiveIdx(nextIdx);
        document.getElementById(`standard-card-${nextIdx}`)?.scrollIntoView({ block: 'nearest' });
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalCount > 0) {
        const prevIdx = (standardActiveIdx - 1 + totalCount) % totalCount;
        setStandardActiveIdx(prevIdx);
        document.getElementById(`standard-card-${prevIdx}`)?.scrollIntoView({ block: 'nearest' });
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (hasCustom && standardActiveIdx === 0) {
        handleApplyCustomStandard();
      } else {
        const itemIdx = hasCustom ? standardActiveIdx - 1 : standardActiveIdx;
        if (itemIdx >= 0 && itemIdx < filteredStandardItems.length) {
          handleSelectStandardItem(filteredStandardItems[itemIdx]);
        } else if (hasCustom) {
          handleApplyCustomStandard();
        }
      }
      return;
    }
  };

  // Format scope lines based on chosen style mode
  const formatScopeLines = (linesArr: string[], mode: DescriptionMode): string => {
    const filtered = linesArr.map(l => l.trim()).filter(Boolean);
    if (mode === 'bullets') return filtered.map(l => `• ${l}`).join('\n');
    if (mode === 'numbered') return filtered.map((l, i) => `${i + 1}. ${l}`).join('\n');
    if (mode === 'hyphen') return filtered.map(l => `- ${l}`).join('\n');
    if (mode === 'arrow') return filtered.map(l => `› ${l}`).join('\n');
    if (mode === 'check') return filtered.map(l => `✓ ${l}`).join('\n');
    return filtered.join('\n');
  };

  // Open Edit Description Modal with intelligent parsing
  const handleOpenEditDescription = (index: number) => {
    const line = lines[index];
    setDescItemName(line.product_name || 'Custom Item');

    const raw = (line.scope_of_work || '').trim();
    if (!raw) {
      setDescMode('bullets');
      setDescLines(['', '', '', '']);
      setFreeformText('');
    } else {
      const splitLines = raw.split('\n').map(l => l.trim()).filter(Boolean);
      
      const isNumbered = splitLines.some(l => /^\d+[\.\)]\s/.test(l));
      const isHyphen = splitLines.some(l => /^[-]\s/.test(l));
      const isArrow = splitLines.some(l => /^[›>→]\s/.test(l));
      const isCheck = splitLines.some(l => /^[✓✔☑]\s/.test(l));
      const isBullet = splitLines.some(l => /^[•*]\s/.test(l));

      let detectedMode: DescriptionMode = 'plain';
      if (isNumbered) detectedMode = 'numbered';
      else if (isHyphen) detectedMode = 'hyphen';
      else if (isArrow) detectedMode = 'arrow';
      else if (isCheck) detectedMode = 'check';
      else if (isBullet) detectedMode = 'bullets';

      setDescMode(detectedMode);

      const cleaned = splitLines.map(l => l.replace(/^([•*✓✔☑›>→-]|(\d+[\.\)]))\s*/, ''));
      const initial = [...cleaned];
      while (initial.length < 4) {
        initial.push('');
      }
      setDescLines(initial);
      setFreeformText(raw);
    }

    setDescTab('structured');
    setEditingScopeIndex(index);
  };

  // Switch between Structured points view and Freeform text view
  const handleSwitchDescTab = (tab: DescriptionEditorTab) => {
    if (tab === 'freeform') {
      setFreeformText(formatScopeLines(descLines, descMode));
    } else {
      const split = freeformText.split('\n').map(l => l.trim()).filter(Boolean);
      const cleaned = split.map(l => l.replace(/^([•*✓✔☑›>→-]|(\d+[\.\)]))\s*/, ''));
      const initial = [...cleaned];
      while (initial.length < 4) {
        initial.push('');
      }
      setDescLines(initial);
    }
    setDescTab(tab);
  };

  // Keyboard navigation inside Edit Description modal
  const handleLineKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, idx: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const updated = [...descLines];
      updated.splice(idx + 1, 0, '');
      setDescLines(updated);
      setTimeout(() => {
        lineInputRefs.current[idx + 1]?.focus();
      }, 20);
    } else if (e.key === 'Backspace' && descLines[idx] === '') {
      if (descLines.length > 4) {
        e.preventDefault();
        const nextIdx = Math.max(0, idx - 1);
        const updated = descLines.filter((_, i) => i !== idx);
        setDescLines(updated);
        setTimeout(() => {
          lineInputRefs.current[nextIdx]?.focus();
        }, 20);
      } else if (idx > 0) {
        e.preventDefault();
        lineInputRefs.current[idx - 1]?.focus();
      }
    } else if (e.key === 'ArrowUp' && e.altKey) {
      e.preventDefault();
      if (idx > 0) {
        const updated = [...descLines];
        const temp = updated[idx - 1];
        updated[idx - 1] = updated[idx];
        updated[idx] = temp;
        setDescLines(updated);
        setTimeout(() => {
          lineInputRefs.current[idx - 1]?.focus();
        }, 20);
      }
    } else if (e.key === 'ArrowDown' && e.altKey) {
      e.preventDefault();
      if (idx < descLines.length - 1) {
        const updated = [...descLines];
        const temp = updated[idx + 1];
        updated[idx + 1] = updated[idx];
        updated[idx] = temp;
        setDescLines(updated);
        setTimeout(() => {
          lineInputRefs.current[idx + 1]?.focus();
        }, 20);
      }
    } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSaveDescriptionModal();
    }
  };

  const handleCapitalizeLines = () => {
    setDescLines(descLines.map(l => {
      const trimmed = l.trim();
      if (!trimmed) return l;
      return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    }));
    toast.success('Capitalized line starts');
  };

  const handleUppercaseLines = () => {
    setDescLines(descLines.map(l => l.toUpperCase()));
    toast.success('Converted to uppercase');
  };

  const handleLowercaseLines = () => {
    setDescLines(descLines.map(l => l.toLowerCase()));
    toast.success('Converted to lowercase');
  };

  const handleTrimLines = () => {
    setDescLines(descLines.map(l => l.trim()));
    toast.success('Trimmed extra spaces');
  };

  const handleCleanEmptyLines = () => {
    const cleaned = descLines.filter(l => l.trim() !== '');
    const initial = [...cleaned];
    while (initial.length < 4) {
      initial.push('');
    }
    setDescLines(initial);
    toast.success('Cleaned empty lines (minimum 4 slots)');
  };

  const handleResetLines = () => {
    setDescLines(['', '', '', '']);
    toast.success('Reset to 4 blank specification lines');
  };

  // Drag and drop handlers for reordering BOQ line items
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', `${index}`);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const updated = [...lines];
    const [movedItem] = updated.splice(draggedIndex, 1);
    updated.splice(targetIndex, 0, movedItem);
    setLines(updated);

    const fromPos = draggedIndex + 1;
    const toPos = targetIndex + 1;
    setDraggedIndex(null);
    setDragOverIndex(null);
    toast.success(`Moved line item #${fromPos} to position #${toPos}`, {
      icon: '↕️',
      duration: 2000,
    });
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleCopyPreview = () => {
    const text = descTab === 'freeform' ? freeformText : formatScopeLines(descLines, descMode);
    navigator.clipboard.writeText(text);
    toast.success('Copied specifications to clipboard');
  };

  // Save Edit Description Modal
  const handleSaveDescriptionModal = () => {
    if (editingScopeIndex === null) return;

    let formatted = '';
    if (descTab === 'freeform') {
      formatted = freeformText.trim();
    } else {
      formatted = formatScopeLines(descLines, descMode);
    }

    const updated = [...lines];
    updated[editingScopeIndex].scope_of_work = formatted;
    if (descItemName.trim()) {
      updated[editingScopeIndex].product_name = descItemName.trim();
      updated[editingScopeIndex].description = descItemName.trim();
    }
    setLines(updated);
    setEditingScopeIndex(null);
    toast.success('Updated item description & specifications');
  };

  // Save Quotation Handler
  const handleSave = async (andPrint: boolean = false) => {
    if (!form.customer_name.trim()) {
      toast.error('Please select a customer or enter customer name');
      return null;
    }
    const validLines = lines.filter(l => l.product_name?.trim() || l.description?.trim());
    if (validLines.length === 0) {
      toast.error('Please add at least one line item');
      return null;
    }

    setIsSaving(true);
    const toastId = toast.loading('Saving quotation...', { icon: '💾' });

    try {
      const todayIso = new Date().toISOString().split('T')[0];
      const expiryIso = form.valid_until || new Date(Date.now() + 30 * 864e5).toISOString().split('T')[0];
      const posState = form.customer_state_name || form.customer_state_code || 'MAHARASHTRA';

      const payload = {
        party_id: form.customer_id || undefined,
        client_id: form.customer_id ? String(form.customer_id) : undefined,
        client_name: form.customer_name,
        client_address: form.customer_address,
        client_city: form.customer_city,
        client_state_name: form.customer_state_name,
        client_state_code: form.customer_state_code,
        client_gst_no: form.customer_gstin,
        quotation_date: form.date || todayIso,
        valid_until: expiryIso,
        place_of_supply: posState,
        ref_no: form.ref_no || undefined,
        subject: form.subject || 'Commercial Proposal',
        salutation: form.salutation,
        introduction: form.introduction,
        scope_of_work: form.product_scope_of_work,
        custom_scope_of_work: form.custom_scope_of_work,
        gst_rate: Number(form.tax_rate) || 18,
        discount: Number(form.discount) || 0,
        subtotal: subtotal,
        gross_total: totalAmount,
        notes: form.terms_conditions,
        terms_conditions: form.terms_conditions,
        status: 'DRAFT',
        items: validLines.map((l, i) => ({
          s_no: i + 1,
          item_id: l.item_id || undefined,
          description: (l.description || l.product_name || 'Item').trim(),
          particulars: (l.product_name || l.description || 'Item').trim(),
          hsn_sac: '9983',
          quantity: Number(l.quantity) || 1,
          qty: Number(l.quantity) || 1,
          unit: 'NOS',
          unit_price: Number(l.unit_price) || 0,
          discount_amount: 0,
          gst_rate: Number(form.tax_rate) || 18,
          scope_of_work: l.scope_of_work,
        })),
        extra_sections: customSections.map((sec, i) => ({
          type: `section_${i}`,
          title: sec.title,
          content: sec.content,
        })),
      };

      let res: any;
      if (isEdit && quoteId) {
        res = await api.updateQuotation(quoteId, payload);
      } else {
        res = await api.createQuotation(payload);
      }
      const newId = String(res?.id || res?.quotation_number || form.ref_no);
      setSavedQuoteId(newId);
      clearDraftOnSave();
      toast.success(isEdit ? 'Quotation updated successfully!' : 'Quotation saved successfully!', { id: toastId });

      if (andPrint) {
        setIsPrintModalOpen(true);
      }
      return newId;
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save quotation', { id: toastId });
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = async () => {
    const effectiveId = savedQuoteId || (isEdit && quoteId ? String(quoteId) : null);
    if (effectiveId) {
      setSavedQuoteId(effectiveId);
      setIsPrintModalOpen(true);
    } else {
      const newId = await handleSave(false);
      if (newId) {
        setSavedQuoteId(newId);
        setIsPrintModalOpen(true);
      }
    }
  };

  // Global Keyboard Shortcuts Binding
  const shortcutsRef = useRef({
    onSave: () => handleSave(),
    onPrint: () => handlePrint(),
    onAddLine: () => handleAddLine(),
    onCustomer: () => handleOpenCustomerSearch(),
    onProduct: () => handleOpenProductSearch(lines.length - 1),
    onSubject: () => openStandardsModal('subject'),
    onSalutation: () => openStandardsModal('salutation'),
    onIntro: () => openStandardsModal('introduction'),
    onTemplate: () => handleOpenLoadTemplate(),
  });

  useEffect(() => {
    shortcutsRef.current = {
      onSave: () => handleSave(),
      onPrint: () => handlePrint(),
      onAddLine: () => handleAddLine(),
      onCustomer: () => handleOpenCustomerSearch(),
      onProduct: () => handleOpenProductSearch(lines.length - 1),
      onSubject: () => openStandardsModal('subject'),
      onSalutation: () => openStandardsModal('salutation'),
      onIntro: () => openStandardsModal('introduction'),
      onTemplate: () => handleOpenLoadTemplate(),
    };
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;

      if (e.key === 'Escape') {
        if (quotationStandardScope !== null) {
          setQuotationStandardScope(null);
          return;
        }
        if (editingScopeIndex !== null) {
          setEditingScopeIndex(null);
          return;
        }
      }

      if (quotationStandardScope !== null || editingScopeIndex !== null) {
        return;
      }

      if (isCmdOrCtrl && e.key.toLowerCase() === 's') {
        e.preventDefault();
        shortcutsRef.current.onSave();
        return;
      }
      if (isCmdOrCtrl && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        shortcutsRef.current.onPrint();
        return;
      }
      if ((isCmdOrCtrl && e.key === 'Enter') || (e.altKey && e.key.toLowerCase() === 'a')) {
        e.preventDefault();
        shortcutsRef.current.onAddLine();
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        shortcutsRef.current.onCustomer();
        return;
      }
      if (isCmdOrCtrl && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        shortcutsRef.current.onProduct();
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        shortcutsRef.current.onSubject();
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        shortcutsRef.current.onSalutation();
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        shortcutsRef.current.onIntro();
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        shortcutsRef.current.onTemplate();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [quotationStandardScope, editingScopeIndex]);

  // Shared Apple HIG Input Styling (Bigger text & friendly neutral contrast)
  const fieldLabelCls = "text-xs font-semibold uppercase tracking-wider text-white/60 block mb-1.5";
  const inputBaseCls = "min-h-[46px] h-12 w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] px-4 text-sm font-medium text-white placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 transition-colors";

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-5 pb-20 w-full min-w-0">
      {/* Draft Restore Notification Banner */}
      <DraftRestoreBanner
        hasDraft={hasDraft}
        draftTimestamp={draftTimestamp}
        onRestore={restoreDraft}
        onDiscard={discardDraft}
        documentType="Quotation"
      />

      {/* ── 1. Top Executive Action Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#15151F] border border-white/[0.08] p-4 sm:p-5 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/quotations')}
            className="min-h-[44px] min-w-[44px] h-11 w-11 rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/80 hover:text-white hover:bg-white/[0.08] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            title="Return to Quotations"
            aria-label="Back to Quotations"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight text-white">New Quotation</h1>
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase bg-amber-500/10 border border-amber-500/20 text-amber-400">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                DRAFTING
              </span>
              {form.ref_no && (
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/[0.08] text-white/80 tabular-nums">
                  {form.ref_no}
                </span>
              )}
            </div>
            <p className="text-xs text-white/60 mt-0.5">
              Configure commercial terms, line items, and template presets.
            </p>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <FormRatingBadge context="quotation" />
          <button
            type="button"
            onClick={handleOpenLoadTemplate}
            className="min-h-[44px] h-11 px-4 rounded-xl border border-white/[0.08] bg-white/[0.03] text-xs font-semibold text-white/90 hover:text-white hover:bg-white/[0.06] transition-colors flex items-center gap-2 cursor-pointer"
            title="Load Pre-saved Template (Alt+L)"
          >
            <FolderOpen size={16} className="text-[#4F8EF7]" />
            <span>Load Template</span>
            <kbd className="hidden lg:inline-flex text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-white/60">Alt+L</kbd>
          </button>

          <button
            type="button"
            onClick={() => setIsSaveTemplateModalOpen(true)}
            className="min-h-[44px] h-11 px-4 rounded-xl border border-white/[0.08] bg-white/[0.03] text-xs font-semibold text-white/90 hover:text-white hover:bg-white/[0.06] transition-colors flex items-center gap-2 cursor-pointer"
            title="Save Current Quote as Template Preset"
          >
            <BookmarkPlus size={16} className="text-purple-400" />
            <span>Save Preset</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={isSaving}
            className="min-h-[44px] h-11 px-4 rounded-xl border border-white/[0.08] bg-white/[0.03] text-xs font-semibold text-white/90 hover:text-white hover:bg-white/[0.06] transition-colors flex items-center gap-2 cursor-pointer"
            title="Print or Export PDF (Cmd+P / Ctrl+P)"
          >
            <Printer size={16} className="text-white/60" />
            <span>Print PDF</span>
            <kbd className="hidden md:inline-flex text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-white/60">⌘P</kbd>
          </button>


          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={isSaving}
            className="min-h-[44px] h-11 px-6 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white text-xs font-semibold transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            title="Save Quotation (Cmd+S / Ctrl+S)"
          >
            <Save size={16} />
            <span>{isSaving ? 'Saving...' : 'Save'}</span>
            <kbd className="hidden sm:inline-flex text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/20 text-white font-bold">⌘S</kbd>
          </button>
        </div>
      </div>

      {/* ── 2. Top Metadata Fields ── */}
      <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        {/* Row 1: Customer, Date, Valid Until */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <div className="flex items-center justify-between mb-1.5">
              <label className={fieldLabelCls}>
                Customer <span className="text-rose-400">*</span>
              </label>
              <button
                type="button"
                onClick={handleOpenCustomerSearch}
                className="text-xs text-[#4F8EF7] hover:text-[#6BA3F9] font-semibold cursor-pointer flex items-center gap-1"
              >
                <span>Directory</span>
                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-white/60">⌥P</kbd>
              </button>
            </div>
            <div
              onClick={handleOpenCustomerSearch}
              className="min-h-[48px] h-12 w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] px-4 cursor-pointer flex items-center justify-between group hover:border-[#4F8EF7]/50 hover:bg-[#20202F] transition-colors"
            >
              <div className="flex items-center gap-3 truncate">
                <Building2 size={18} className="text-[#4F8EF7] shrink-0" />
                <span className={form.customer_name ? 'text-white font-semibold text-sm truncate' : 'text-white/60 text-sm'}>
                  {form.customer_name ? `${form.customer_name}${form.customer_company ? ` (${form.customer_company})` : ''}` : 'Click to search customers (instant GSTIN, state code, address)...'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {form.customer_gstin && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold">
                    GST: {form.customer_gstin}
                  </span>
                )}
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/[0.06] text-white/60 group-hover:text-[#4F8EF7] group-hover:bg-[#4F8EF7]/12 transition-colors">
                  ⌥P Search
                </span>
              </div>
            </div>
          </div>

          <div className="md:col-span-3">
            <label className={fieldLabelCls}>Date</label>
            <input
              type="date"
              value={form.date}
              onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
              className={inputBaseCls}
            />
          </div>

          <div className="md:col-span-3">
            <label className={fieldLabelCls}>Valid Until</label>
            <input
              type="date"
              value={form.valid_until}
              onChange={e => setForm(f => ({ ...f, valid_until: e.target.value }))}
              className={inputBaseCls}
            />
          </div>
        </div>

        {/* Row 2: Subject / Project Title (Quotation Specific) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className={fieldLabelCls}>
              Subject / Project Title <span className="text-rose-400">*</span>
            </label>
            <button
              type="button"
              onClick={() => openStandardsModal('subject')}
              className="text-xs text-[#4F8EF7] hover:text-[#6BA3F9] font-semibold cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles size={13} className="text-[#4F8EF7]" />
              <span>Pick from Standards</span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-white/60">Alt+S</kbd>
            </button>
          </div>
          <div className="relative">
            <input
              type="text"
              value={form.subject}
              onClick={() => openStandardsModal('subject')}
              onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
              placeholder="Click to search subjects or enter custom..."
              className={`${inputBaseCls} cursor-pointer pr-36`}
            />
            <div className="absolute right-28 top-1/2 -translate-y-1/2 flex items-center">
              <SparkleButton
                value={form.subject}
                fieldType="subject"
                title="AI Formulate Subject (4 Styles)"
                onApply={(newVal) => setForm(f => ({ ...f, subject: newVal }))}
              />
            </div>
            <button
              type="button"
              onClick={() => openStandardsModal('subject')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-[#4F8EF7]/12 text-[#4F8EF7] hover:bg-[#4F8EF7]/20 transition-colors cursor-pointer flex items-center gap-1"
              title="Open Subject Standards Directory (Alt+S)"
            >
              <Search size={13} />
              <span>Standards</span>
            </button>
          </div>
        </div>

        {/* Row 3: Salutation (Quotation Specific) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className={fieldLabelCls}>Salutation</label>
            <button
              type="button"
              onClick={() => openStandardsModal('salutation')}
              className="text-xs text-[#4F8EF7] hover:text-[#6BA3F9] font-semibold cursor-pointer flex items-center gap-1.5"
            >
              <Mail size={13} className="text-[#4F8EF7]" />
              <span>Choose Salutation</span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-white/60">Alt+T</kbd>
            </button>
          </div>
          <div className="relative">
            <input
              type="text"
              value={form.salutation}
              onClick={() => openStandardsModal('salutation')}
              onChange={e => setForm(f => ({ ...f, salutation: e.target.value }))}
              placeholder="Dear Sir/Madam..."
              className={`${inputBaseCls} cursor-pointer pr-28`}
            />
            <button
              type="button"
              onClick={() => openStandardsModal('salutation')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-[#4F8EF7]/12 text-[#4F8EF7] hover:bg-[#4F8EF7]/20 transition-colors cursor-pointer flex items-center gap-1"
              title="Choose Standard Salutation (Alt+T)"
            >
              <Search size={13} />
              <span>Standards</span>
            </button>
          </div>
        </div>

        {/* Row 4: Introduction (Quotation Specific) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className={fieldLabelCls}>Introduction (Optional)</label>
            <button
              type="button"
              onClick={() => openStandardsModal('introduction')}
              className="text-xs text-[#4F8EF7] hover:text-[#6BA3F9] font-semibold cursor-pointer flex items-center gap-1.5"
            >
              <BookOpen size={13} className="text-[#4F8EF7]" />
              <span>Choose Standard Intro</span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-white/60">Alt+I</kbd>
            </button>
          </div>
          <div className="relative">
            <textarea
              rows={2}
              value={form.introduction}
              onClick={() => openStandardsModal('introduction')}
              onChange={e => setForm(f => ({ ...f, introduction: e.target.value }))}
              placeholder="Click to select or type a custom introduction..."
              className="w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] p-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 transition-colors resize-y min-h-[64px] scrollbar-none [&::-webkit-scrollbar]:hidden pr-28 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => openStandardsModal('introduction')}
              className="absolute right-2.5 top-3 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-[#4F8EF7]/12 text-[#4F8EF7] hover:bg-[#4F8EF7]/20 transition-colors cursor-pointer flex items-center gap-1"
              title="Choose Standard Intro (Alt+I)"
            >
              <Search size={13} />
              <span>Standards</span>
            </button>
          </div>
        </div>

        {/* Row 5: Auto-Generated Scope of Work (from Products) */}
        <div>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#4F8EF7] block mb-1.5 flex items-center gap-2">
            <span>Auto-Generated Scope of Work (from Products)</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#4F8EF7]/10 text-[#4F8EF7] border border-[#4F8EF7]/20 normal-case">
              Read-only live compilation
            </span>
          </label>
          <textarea
            rows={3}
            readOnly
            value={form.product_scope_of_work}
            placeholder="This will automatically populate based on the products you select..."
            className="w-full rounded-xl border border-dashed border-[#4F8EF7]/30 bg-[#4F8EF7]/[0.03] p-3.5 text-sm text-white/90 placeholder:text-white/40 focus:outline-none transition-colors resize-y leading-relaxed font-mono scrollbar-none [&::-webkit-scrollbar]:hidden"
          />
        </div>

        {/* Row 6: Custom Scope of Work */}
        <div>
          <label className={fieldLabelCls}>Custom Scope of Work</label>
          <textarea
            rows={3}
            value={form.custom_scope_of_work}
            onChange={e => setForm(f => ({ ...f, custom_scope_of_work: e.target.value }))}
            placeholder="Define project boundaries, phases, specific inclusions..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] p-3 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 transition-colors resize-y leading-relaxed scrollbar-none [&::-webkit-scrollbar]:hidden"
          />
        </div>
      </div>

      {/* ── 3. Bill of Quantities (BOQ) Box ── */}
      <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
        {/* BOQ Header */}
        <div className="p-4 sm:px-6 flex justify-between items-center border-b border-white/[0.06] bg-[#15151F]">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-bold text-white tracking-tight">Bill of Quantities</h2>
              <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-md bg-[#4F8EF7]/12 border border-[#4F8EF7]/25 text-[#4F8EF7]">
                {lines.length} {lines.length === 1 ? 'Item' : 'Items'}
              </span>
            </div>
            <p className="text-xs text-white/60 mt-0.5">
              Select products from master catalog or enter custom line items.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAddLine}
            className="min-h-[44px] h-11 px-4 rounded-xl bg-[#4F8EF7]/12 text-[#4F8EF7] border border-[#4F8EF7]/25 hover:bg-[#4F8EF7]/20 text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer shadow-sm"
            title="Add Line Item (Alt+A or Cmd+Enter)"
          >
            <Plus size={16} />
            <span>Add Line Item</span>
            <kbd className="hidden sm:inline-flex text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#4F8EF7]/20 text-[#4F8EF7]">Alt+A</kbd>
          </button>
        </div>

        {/* BOQ Table with Fixed Width Columns and Drag & Drop Reordering */}
        <div className="overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <table className="w-full table-fixed text-left border-collapse">
            <colgroup>
              <col className="w-12" /> {/* 1. Drag & Drop Grip Handle */}
              <col className="w-[30%] min-w-[220px]" /> {/* 2. Item Heading & Particulars */}
              <col className="w-[32%] min-w-[240px]" /> {/* 3. Scope of Work & Specifications */}
              <col className="w-12" /> {/* 4. Expand Modal */}
              <col className="w-24 min-w-[80px]" /> {/* 5. Qty */}
              <col className="w-32 min-w-[110px]" /> {/* 6. Price (₹) */}
              <col className="w-36 min-w-[120px]" /> {/* 7. Total (₹) */}
              <col className="w-14" /> {/* 8. Delete / Action */}
            </colgroup>
            <thead>
              <tr className="bg-[#101018] border-b border-white/[0.08] text-xs font-semibold uppercase tracking-wider text-white/80 select-none">
                <th className="px-2 py-3 w-12 text-center text-white/40 font-mono text-[11px]" title="Drag handle to reorder">
                  #
                </th>
                <th className="px-4 py-3 w-[30%] truncate">Item Heading &amp; Particulars</th>
                <th className="px-4 py-3 w-[32%] truncate">Scope of Work &amp; Specifications</th>
                <th className="px-1 py-3 w-12 text-center"></th>
                <th className="px-3 py-3 w-24 text-right">Qty</th>
                <th className="px-3 py-3 w-32 text-right">Price (₹)</th>
                <th className="px-4 py-3 w-36 text-right">Total (₹)</th>
                <th className="px-2 py-3 w-14 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04] text-sm bg-[#15151F]">
              {lines.map((line, i) => {
                const lineTotal = (Number(line.quantity) || 0) * (Number(line.unit_price) || 0);

                return (
                  <tr
                    key={line.id}
                    onDragOver={e => handleDragOver(e, i)}
                    onDrop={e => handleDrop(e, i)}
                    className={`transition-all duration-150 group ${
                      draggedIndex === i ? 'opacity-35 bg-[#4F8EF7]/10' : 'hover:bg-white/[0.02]'
                    } ${
                      dragOverIndex === i && draggedIndex !== i ? 'border-t-2 border-[#4F8EF7] bg-[#4F8EF7]/10' : ''
                    }`}
                  >
                    {/* Drag Grip Handle & Item Position */}
                    <td className="px-2 py-3 text-center align-top select-none">
                      <div
                        draggable
                        onDragStart={e => handleDragStart(e, i)}
                        onDragEnd={handleDragEnd}
                        className="min-h-[44px] h-11 flex items-center justify-center gap-1 text-white/40 hover:text-[#4F8EF7] cursor-grab active:cursor-grabbing hover:bg-white/[0.06] rounded-xl transition-all"
                        title="Click and drag to change item position"
                      >
                        <GripVertical size={16} className="shrink-0" />
                        <span className="text-[11px] font-mono font-semibold">{i + 1}</span>
                      </div>
                    </td>

                    {/* Product Column with Dedicated Product Smart Search (Fixed / Overflow Clamped) */}
                    <td className="px-4 py-3 align-top overflow-hidden">
                      <div className="flex items-center gap-1.5">
                        <div
                          onClick={() => handleOpenProductSearch(i)}
                          title={line.product_name || 'Select Product / ⌘K'}
                          className="flex-1 min-h-[44px] h-11 px-3.5 py-2.5 rounded-xl border border-white/[0.08] bg-[#1E1E2A] hover:border-[#4F8EF7]/50 hover:bg-[#20202F] text-sm cursor-pointer transition-colors flex items-center justify-between group overflow-hidden"
                        >
                          <span className={`truncate mr-2 ${line.product_name ? 'text-white font-semibold text-sm' : 'text-white/60 text-sm'}`}>
                            {line.product_name || 'Select Product / ⌘K...'}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-white/60 group-hover:text-[#4F8EF7] group-hover:bg-[#4F8EF7]/12 transition-colors shrink-0">
                            ⌘K
                          </span>
                        </div>
                        {line.product_name && (
                          <SparkleButton
                            value={line.product_name}
                            fieldType="item_name"
                            title="Refine Item Title (4 Styles)"
                            onApply={(newVal) => {
                              const updated = [...lines];
                              updated[i].product_name = newVal;
                              setLines(updated);
                            }}
                          />
                        )}
                      </div>
                    </td>

                    {/* Scope of Work Column (Fixed Height, Contained, No Horizontal Overflow) */}
                    <td className="px-4 py-3 align-top overflow-hidden">
                      <div className="relative">
                        <textarea
                          rows={1}
                          value={line.scope_of_work}
                          onChange={e => {
                            const updated = [...lines];
                            updated[i].scope_of_work = e.target.value;
                            setLines(updated);
                          }}
                          placeholder="Inclusions, technical specifications, warranty terms..."
                          className="w-full min-h-[44px] h-11 max-h-24 rounded-xl border border-white/[0.08] bg-[#1E1E2A] p-2.5 pr-8 text-sm text-white/90 placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] transition-colors resize-none overflow-y-auto leading-relaxed font-mono scrollbar-none [&::-webkit-scrollbar]:hidden"
                        />
                        <div className="absolute right-1.5 top-2">
                          <SparkleButton
                            value={line.scope_of_work || line.product_name}
                            fieldType="sow"
                            title="Refine Scope of Work (4 Styles)"
                            onApply={(newVal) => {
                              const updated = [...lines];
                              updated[i].scope_of_work = newVal;
                              setLines(updated);
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Diagonal Expand Button for Edit Description Modal */}
                    <td className="px-1 py-3 text-center align-top">
                      <button
                        type="button"
                        onClick={() => handleOpenEditDescription(i)}
                        className="min-h-[44px] min-w-[40px] w-10 h-11 rounded-xl text-[#4F8EF7] hover:text-[#6BA3F9] hover:bg-[#4F8EF7]/10 transition-colors inline-flex items-center justify-center cursor-pointer"
                        title="Open Description & Points Editor"
                        aria-label="Edit description points"
                      >
                        <Maximize2 size={16} />
                      </button>
                    </td>

                    {/* Qty (Fixed Width, Right Aligned) */}
                    <td className="px-3 py-3 text-right align-top overflow-hidden">
                      <input
                        type="number"
                        min={1}
                        value={line.quantity}
                        onChange={e => {
                          const updated = [...lines];
                          updated[i].quantity = e.target.value === '' ? '' : Number(e.target.value);
                          setLines(updated);
                        }}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && i === lines.length - 1) {
                            e.preventDefault();
                            handleAddLine();
                          }
                        }}
                        className="min-h-[44px] h-11 w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] px-2.5 text-right text-sm text-white font-mono font-semibold tabular-nums focus:outline-none focus:border-[#4F8EF7]"
                      />
                    </td>

                    {/* Price (Fixed Width, Right Aligned) */}
                    <td className="px-3 py-3 text-right align-top overflow-hidden">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={line.unit_price}
                        onChange={e => {
                          const updated = [...lines];
                          updated[i].unit_price = e.target.value === '' ? '' : Number(e.target.value);
                          setLines(updated);
                        }}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && i === lines.length - 1) {
                            e.preventDefault();
                            handleAddLine();
                          }
                        }}
                        placeholder="0.00"
                        className="min-h-[44px] h-11 w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] px-2.5 text-right text-sm text-white font-mono font-semibold tabular-nums focus:outline-none focus:border-[#4F8EF7]"
                      />
                    </td>

                    {/* Total (Fixed Width, Right Aligned) */}
                    <td className="px-4 py-3 text-right font-mono font-bold text-white tabular-nums text-sm sm:text-base whitespace-nowrap align-top overflow-hidden">
                      <div className="min-h-[44px] h-11 flex items-center justify-end">
                        {lineTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </td>

                    {/* Delete Action Button */}
                    <td className="px-2 py-3 text-center align-top">
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(i)}
                        className="min-h-[44px] min-w-[40px] w-10 h-11 rounded-xl text-rose-400/80 hover:text-rose-400 hover:bg-rose-500/10 transition-colors inline-flex items-center justify-center cursor-pointer"
                        title="Delete Line Item"
                        aria-label={`Delete line ${i + 1}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totals Section */}
        <div className="p-6 bg-[#101018] border-t border-white/[0.08] flex justify-end">
          <div className="w-full max-w-md space-y-3.5">
            {/* Subtotal */}
            <div className="flex justify-between items-center text-sm text-white/80">
              <span className="font-medium">Subtotal</span>
              <span className="font-mono text-base font-bold text-white tabular-nums">
                {serverTaxSummary ? fmtAmt(serverTaxSummary.total_taxable) : fmtAmt(subtotal)}
              </span>
            </div>

            {/* GST Dropdown & Breakdown */}
            <div className="flex justify-between items-center text-sm text-white/80">
              <div className="flex items-center gap-3">
                <span className="font-medium">GST Rate</span>
                <select
                  value={form.tax_rate}
                  onChange={e => setForm(f => ({ ...f, tax_rate: Number(e.target.value) }))}
                  className="rounded-xl border border-white/[0.1] bg-[#1E1E2A] px-3.5 py-1.5 text-xs font-semibold text-[#4F8EF7] focus:outline-none focus:border-[#4F8EF7] cursor-pointer"
                >
                  <option value={0} className="bg-[#1E1E2A] text-white">0% (Exempt)</option>
                  <option value={5} className="bg-[#1E1E2A] text-white">5%</option>
                  <option value={12} className="bg-[#1E1E2A] text-white">12%</option>
                  <option value={18} className="bg-[#1E1E2A] text-white">18%</option>
                  <option value={28} className="bg-[#1E1E2A] text-white">28%</option>
                </select>
              </div>

              <span className="font-mono text-base font-bold text-white tabular-nums">
                {form.tax_rate > 0 ? (serverTaxSummary ? fmtAmt(serverTaxSummary.total_tax) : fmtAmt(taxAmount)) : 'Exempt'}
              </span>
            </div>

            {/* Statutory Tax Split (Intra-State CGST/SGST vs Inter-State IGST) */}
            {serverTaxSummary && form.tax_rate > 0 && (
              <div className="bg-[#151522] rounded-xl p-3 border border-white/[0.05] space-y-2 text-xs">
                {serverTaxSummary.is_intra_state ? (
                  <>
                    <div className="flex justify-between text-white/70">
                      <span>CGST ({(form.tax_rate / 2)}%)</span>
                      <span className="font-mono tabular-nums text-white/90">{fmtAmt(serverTaxSummary.total_cgst)}</span>
                    </div>
                    <div className="flex justify-between text-white/70">
                      <span>SGST ({(form.tax_rate / 2)}%)</span>
                      <span className="font-mono tabular-nums text-white/90">{fmtAmt(serverTaxSummary.total_sgst)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-white/70">
                    <span>IGST ({form.tax_rate}%)</span>
                    <span className="font-mono tabular-nums text-white/90">{fmtAmt(serverTaxSummary.total_igst)}</span>
                  </div>
                )}
                {serverTaxSummary.round_off !== 0 && (
                  <div className="flex justify-between text-white/60 pt-1 border-t border-white/[0.05]">
                    <span>Round Off</span>
                    <span className="font-mono tabular-nums">{fmtAmt(serverTaxSummary.round_off)}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-mono pt-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Statutory Nomo Tax Engine Verified</span>
                </div>
              </div>
            )}

            {/* Total Amount */}
            <div className="pt-3 border-t border-white/[0.08] flex justify-between items-baseline">
              <span className="text-base font-extrabold text-white">Total Amount</span>
              <span className="text-3xl font-black font-mono text-[#4F8EF7] tabular-nums tracking-tight">
                {serverTaxSummary ? fmtAmt(serverTaxSummary.grand_total) : fmtAmt(totalAmount)}
              </span>
            </div>

            {/* Amount in words */}
            <p className="text-xs text-white/60 text-right italic leading-relaxed">
              {serverTaxSummary?.amount_in_words || amountInWords(totalAmount)}
            </p>
          </div>
        </div>
      </div>

      {/* ── 4. Terms & Conditions Box ── */}
      <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-sm">
        <label className={fieldLabelCls}>Terms &amp; Conditions</label>
        <textarea
          rows={6}
          value={form.terms_conditions}
          onChange={e => setForm(f => ({ ...f, terms_conditions: e.target.value }))}
          placeholder="Payment terms, delivery schedules, warranty..."
          className="w-full rounded-xl border border-white/[0.08] bg-[#1E1E2A] p-4 text-sm font-mono text-white/90 placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] focus:ring-1 focus:ring-[#4F8EF7]/40 transition-colors resize-y leading-relaxed scrollbar-none [&::-webkit-scrollbar]:hidden"
        />
      </div>

      {/* ── 5. Dynamic Custom Sections Builder ── */}
      <div className="bg-[#15151F] border border-white/[0.08] rounded-2xl p-5 shadow-sm">
        <div className="flex justify-between items-center pb-3.5 mb-4 border-b border-white/[0.06]">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Custom Sections
            </h2>
            <p className="text-xs text-white/60 mt-0.5">
              Add bespoke marketing, warranty, or project delivery annexures.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCustomSections([...customSections, { id: `sec-${Date.now()}`, title: 'New Section', content: '' }])}
            className="min-h-[44px] h-11 px-4 rounded-xl bg-[#4F8EF7]/12 text-[#4F8EF7] border border-[#4F8EF7]/25 hover:bg-[#4F8EF7]/20 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={15} />
            <span>Add Section</span>
          </button>
        </div>

        <div className="space-y-4">
          {customSections.map((sec, i) => (
            <div
              key={sec.id}
              className="bg-[#101018] border border-white/[0.06] rounded-xl p-4 space-y-3"
            >
              {/* Section Header Controls */}
              <div className="flex justify-between items-center">
                <input
                  type="text"
                  value={sec.title}
                  onChange={e => {
                    const updated = [...customSections];
                    updated[i].title = e.target.value;
                    setCustomSections(updated);
                  }}
                  placeholder="Section Title..."
                  className="bg-transparent border-b border-white/[0.1] text-sm font-bold text-[#4F8EF7] focus:outline-none focus:border-[#4F8EF7] pb-1 w-72"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (i > 0) {
                        const updated = [...customSections];
                        const temp = updated[i - 1];
                        updated[i - 1] = updated[i];
                        updated[i] = temp;
                        setCustomSections(updated);
                      }
                    }}
                    disabled={i === 0}
                    className="w-8 h-8 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.05] disabled:opacity-20 transition-colors flex items-center justify-center cursor-pointer"
                    title="Move Up"
                  >
                    ↑
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (i < customSections.length - 1) {
                        const updated = [...customSections];
                        const temp = updated[i + 1];
                        updated[i + 1] = updated[i];
                        updated[i] = temp;
                        setCustomSections(updated);
                      }
                    }}
                    disabled={i === customSections.length - 1}
                    className="w-8 h-8 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.05] disabled:opacity-20 transition-colors flex items-center justify-center cursor-pointer"
                    title="Move Down"
                  >
                    ↓
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomSections(customSections.filter((_, idx) => idx !== i))}
                    className="w-8 h-8 rounded-lg text-rose-400/80 hover:text-rose-400 hover:bg-rose-500/10 transition-colors flex items-center justify-center cursor-pointer ml-1"
                    title="Delete Section"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              {/* Section Content */}
              <textarea
                rows={5}
                value={sec.content}
                onChange={e => {
                  const updated = [...customSections];
                  updated[i].content = e.target.value;
                  setCustomSections(updated);
                }}
                placeholder="Enter content or bullet points here..."
                className="w-full rounded-xl border border-white/[0.08] bg-[#15151F] p-4 text-sm text-white/90 placeholder:text-white/40 focus:outline-none focus:border-[#4F8EF7] transition-colors resize-y leading-relaxed font-mono scrollbar-none [&::-webkit-scrollbar]:hidden"
              />
            </div>
          ))}
        </div>
      </div>

      {/* ── 6. Remade Apple HIG Edit Description & Specifications Modal (Prominent Heading) ── */}
      <AnimatePresence>
        {editingScopeIndex !== null && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="desc-modal-title"
            onKeyDown={e => {
              if (e.key === 'Escape') {
                e.preventDefault();
                setEditingScopeIndex(null);
              } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                handleSaveDescriptionModal();
              }
            }}
          >
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/80 backdrop-blur-2xl"
              onClick={() => setEditingScopeIndex(null)}
            />

            {/* Modal Sheet Window */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', damping: 30, stiffness: 420 }}
              className="relative z-10 bg-[#0C101D]/95 backdrop-blur-3xl border border-white/[0.12] rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-[0_32px_80px_rgba(0,0,0,0.85)] text-left"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="px-6 py-4.5 flex items-center justify-between border-b border-white/[0.08] bg-white/[0.02] shrink-0">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#4F8EF7]/15 text-[#4F8EF7] border border-[#4F8EF7]/30 flex items-center justify-center shrink-0 shadow-sm">
                    <FileText size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#4F8EF7] bg-[#4F8EF7]/10 px-2 py-0.5 rounded border border-[#4F8EF7]/20">
                        BOQ LINE ITEM #{editingScopeIndex + 1}
                      </span>
                      <span className="text-xs text-white/50 hidden sm:inline">
                        Description &amp; Technical Specifications
                      </span>
                    </div>
                    <h2 id="desc-modal-title" className="text-lg font-bold text-white tracking-tight mt-0.5">
                      Edit Description &amp; Specifications
                    </h2>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <motion.button
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    type="button"
                    onClick={() => setEditingScopeIndex(null)}
                    className="w-8 h-8 rounded-full bg-white/[0.06] text-[#7B7B8E] hover:text-[#EEEEF0] hover:bg-white/[0.12] flex items-center justify-center transition-colors cursor-pointer border-0"
                    aria-label="Close dialog"
                  >
                    <X size={15} />
                  </motion.button>
                </div>
              </div>

              {/* Body: Split Workspace */}
              <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
                {/* Left Column: Form & Points Editor (Scrollable) */}
                <div className="flex-1 flex flex-col p-6 sm:p-7 overflow-y-auto space-y-5 scrollbar-none [&::-webkit-scrollbar]:hidden">
                  
                  {/* ── 1. PROMINENT HEADING CARD (USER EXPLICIT: "ALSO SHOW THE HEADING PLZ") ── */}
                  <div className="p-4.5 rounded-2xl bg-white/[0.03] border border-white/[0.09] space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold uppercase tracking-wider text-[#4F8EF7] flex items-center gap-2">
                        <Tag size={13} />
                        <span>Item Heading &amp; Title</span>
                      </label>
                      <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-full border border-emerald-400/20">
                        Primary Title
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={120}
                      value={descItemName}
                      onChange={e => setDescItemName(e.target.value)}
                      placeholder="e.g. 5MP IP Dome Camera with Night Vision & PoE"
                      className="w-full text-base sm:text-lg font-bold text-white bg-white/[0.05] border border-white/[0.12] focus:border-[#4F8EF7] rounded-xl px-4 py-3 outline-none transition-all placeholder:text-white/30"
                    />
                    <div className="flex items-center justify-between text-[11px] text-white/50">
                      <span>This Heading is printed prominently in the Quotation BOQ table and Proposal.</span>
                      <span className="font-mono">{descItemName.length}/120</span>
                    </div>
                  </div>

                  {/* ── 2. VIEW MODE TOGGLE & BULLET PICKER (APPLE HIG SEGMENTED CONTROL) ── */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    {/* View Mode Segmented Tab */}
                    <div className="inline-flex p-1 bg-white/[0.04] border border-white/[0.08] rounded-xl self-start sm:self-auto shadow-inner">
                      <button
                        type="button"
                        onClick={() => handleSwitchDescTab('structured')}
                        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          descTab === 'structured'
                            ? 'bg-[#4F8EF7] text-white shadow-sm'
                            : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <List size={14} />
                        <span>Points List</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchDescTab('freeform')}
                        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          descTab === 'freeform'
                            ? 'bg-[#4F8EF7] text-white shadow-sm'
                            : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <AlignLeft size={14} />
                        <span>Continuous Text</span>
                      </button>
                    </div>

                    {/* Marker Style Pills (Only shown when descTab is 'structured') */}
                    {descTab === 'structured' && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-white/40 mr-1">
                          Marker:
                        </span>
                        {[
                          { id: 'bullets' as const, label: '• Bullet' },
                          { id: 'numbered' as const, label: '1. Number' },
                          { id: 'hyphen' as const, label: '- Hyphen' },
                          { id: 'arrow' as const, label: '› Pointer' },
                          { id: 'check' as const, label: '✓ Check' },
                          { id: 'plain' as const, label: 'None (Plain)' },
                        ].map(style => (
                          <button
                            key={style.id}
                            type="button"
                            onClick={() => setDescMode(style.id)}
                            className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                              descMode === style.id
                                ? 'bg-[#4F8EF7]/20 border-[#4F8EF7] text-[#4F8EF7] font-semibold shadow-sm'
                                : 'bg-white/[0.03] border-white/[0.06] text-white/60 hover:text-white hover:bg-white/[0.06]'
                            }`}
                          >
                            {style.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* ── 3. POINTS CONTENT OR FREEFORM TEXTAREA ── */}
                  {descTab === 'structured' ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.06]">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                          Specification Points ({descLines.length})
                        </span>
                        <div className="text-[11px] text-white/50 flex items-center gap-1.5">
                          <span>Press</span>
                          <kbd className="px-1.5 py-0.5 rounded bg-white/[0.08] text-[#4F8EF7] font-mono text-[10px]">↵ Enter</kbd>
                          <span>to add next point</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {descLines.map((lineVal, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2.5 p-2 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:border-[#4F8EF7]/30 transition-all group"
                          >
                            {/* Point Marker */}
                            <div className="w-8 h-8 rounded-lg bg-[#4F8EF7]/10 border border-[#4F8EF7]/20 flex items-center justify-center shrink-0">
                              {descMode === 'bullets' ? (
                                <div className="w-2 h-2 rounded-full bg-[#4F8EF7]" />
                              ) : descMode === 'numbered' ? (
                                <span className="text-xs font-mono font-bold text-[#4F8EF7]">{idx + 1}</span>
                              ) : descMode === 'hyphen' ? (
                                <span className="text-xs font-mono font-bold text-[#4F8EF7]">-</span>
                              ) : descMode === 'arrow' ? (
                                <ChevronRight size={14} className="text-[#4F8EF7]" />
                              ) : descMode === 'check' ? (
                                <Check size={14} className="text-emerald-400 stroke-[2.5]" />
                              ) : (
                                <span className="text-[10px] font-mono text-white/50">{idx + 1}</span>
                              )}
                            </div>

                            {/* Input Field */}
                            <input
                              ref={el => {
                                lineInputRefs.current[idx] = el;
                              }}
                              type="text"
                              value={lineVal}
                              onChange={e => {
                                const updated = [...descLines];
                                updated[idx] = e.target.value;
                                setDescLines(updated);
                              }}
                              onKeyDown={e => handleLineKeyDown(e, idx)}
                              placeholder={`Specification point ${idx + 1}...`}
                              className="flex-1 h-9 px-3.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-xs sm:text-sm outline-none focus:border-[#4F8EF7] transition-colors placeholder:text-white/30"
                            />

                            {/* Action Buttons */}
                            <div className="flex items-center gap-1 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => {
                                  if (idx > 0) {
                                    const updated = [...descLines];
                                    const temp = updated[idx - 1];
                                    updated[idx - 1] = updated[idx];
                                    updated[idx] = temp;
                                    setDescLines(updated);
                                  }
                                }}
                                disabled={idx === 0}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/[0.08] disabled:opacity-20 cursor-pointer"
                                title="Move up"
                              >
                                <MoveUp size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (idx < descLines.length - 1) {
                                    const updated = [...descLines];
                                    const temp = updated[idx + 1];
                                    updated[idx + 1] = updated[idx];
                                    updated[idx] = temp;
                                    setDescLines(updated);
                                  }
                                }}
                                disabled={idx === descLines.length - 1}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/[0.08] disabled:opacity-20 cursor-pointer"
                                title="Move down"
                              >
                                <MoveDown size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = descLines.filter((_, i) => i !== idx);
                                  while (updated.length < 4) {
                                    updated.push('');
                                  }
                                  setDescLines(updated);
                                }}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                                title="Delete point"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Add Point Action */}
                      <button
                        type="button"
                        onClick={() => {
                          const newLen = descLines.length;
                          setDescLines([...descLines, '']);
                          setTimeout(() => {
                            lineInputRefs.current[newLen]?.focus();
                          }, 20);
                        }}
                        className="w-full h-10 px-4 rounded-xl bg-[#4F8EF7]/10 border border-[#4F8EF7]/25 hover:bg-[#4F8EF7]/18 text-[#4F8EF7] font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Plus size={15} />
                        <span>Add Specification Point</span>
                        <span className="text-[10px] text-[#4F8EF7]/60 font-mono">(or hit Enter)</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 flex-1 flex flex-col">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                        Continuous Text
                      </label>
                      <textarea
                        rows={12}
                        value={freeformText}
                        onChange={e => setFreeformText(e.target.value)}
                        placeholder="Enter full specifications or scope details here. Each new line will be formatted in the final proposal..."
                        className="w-full flex-1 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 text-xs sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4F8EF7] transition-colors resize-none leading-relaxed font-mono min-h-[280px]"
                      />
                    </div>
                  )}

                  {/* Utilities Row */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={handleCapitalizeLines}
                      className="h-7 px-2.5 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[11px] text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      Sentence case
                    </button>
                    <button
                      type="button"
                      onClick={handleUppercaseLines}
                      className="h-7 px-2.5 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[11px] text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      UPPERCASE
                    </button>
                    <button
                      type="button"
                      onClick={handleTrimLines}
                      className="h-7 px-2.5 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[11px] text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      Trim spaces
                    </button>
                    <button
                      type="button"
                      onClick={handleCleanEmptyLines}
                      className="h-7 px-2.5 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[11px] text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      Clean Empty
                    </button>
                    <button
                      type="button"
                      onClick={handleResetLines}
                      className="h-7 px-2.5 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[11px] text-white/50 hover:text-white hover:bg-white/[0.06] transition-colors ml-auto cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {/* Right Column: Live Proposal Preview (PROMINENT HEADING DISPLAY) */}
                <div className="w-full lg:w-[380px] xl:w-[420px] bg-[#0A0D18]/90 border-t lg:border-t-0 lg:border-l border-white/[0.08] p-6 flex flex-col justify-between shrink-0 overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                      <div className="flex items-center gap-2">
                        <Eye size={14} className="text-[#4F8EF7]" />
                        <span className="text-xs font-bold uppercase tracking-wider text-[#4F8EF7]">
                          Live Proposal Preview
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyPreview}
                        className="h-7 px-2.5 rounded-lg border border-white/[0.08] bg-white/[0.04] text-[11px] text-white/80 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Copy size={11} />
                        <span>Copy</span>
                      </button>
                    </div>

                    {/* Simulated Document Card with Prominent Heading */}
                    <div className="p-5 rounded-2xl bg-[#121626] border border-white/[0.1] text-xs font-mono shadow-inner space-y-3.5">
                      {/* ── HEADING DISPLAY (PROMINENT AND UNMISTAKABLE) ── */}
                      <div className="border-b border-white/[0.1] pb-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-[#4F8EF7]">
                            ITEM HEADING
                          </span>
                          <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-[#4F8EF7]/15 text-[#4F8EF7] font-semibold border border-[#4F8EF7]/25">
                            BOQ #{(editingScopeIndex ?? 0) + 1}
                          </span>
                        </div>
                        <h4 className="font-bold text-base text-white tracking-tight leading-snug">
                          {descItemName.trim() || 'Item Heading / Title'}
                        </h4>
                      </div>

                      {/* Specifications List */}
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-white/50 block mb-2">
                          SPECIFICATIONS &amp; SCOPE
                        </span>
                        {(descTab === 'freeform' ? freeformText.split('\n') : descLines).filter(Boolean).length === 0 ? (
                          <p className="text-white/40 italic py-4 text-center">No specification points entered yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {(descTab === 'freeform' ? freeformText.split('\n') : descLines).filter(Boolean).map((line, lIdx) => (
                              <div key={lIdx} className="text-white/90 flex items-start gap-2.5 leading-relaxed text-xs">
                                {descTab === 'freeform' ? (
                                  <span>{line}</span>
                                ) : descMode === 'bullets' ? (
                                  <>
                                    <span className="text-[#4F8EF7] select-none font-bold shrink-0">•</span>
                                    <span>{line}</span>
                                  </>
                                ) : descMode === 'numbered' ? (
                                  <>
                                    <span className="text-[#4F8EF7] select-none font-bold tabular-nums shrink-0">{lIdx + 1}.</span>
                                    <span>{line}</span>
                                  </>
                                ) : descMode === 'hyphen' ? (
                                  <>
                                    <span className="text-[#4F8EF7] select-none font-bold shrink-0">-</span>
                                    <span>{line}</span>
                                  </>
                                ) : descMode === 'arrow' ? (
                                  <>
                                    <span className="text-[#4F8EF7] select-none shrink-0">›</span>
                                    <span>{line}</span>
                                  </>
                                ) : descMode === 'check' ? (
                                  <>
                                    <span className="text-emerald-400 select-none shrink-0 font-bold">✓</span>
                                    <span>{line}</span>
                                  </>
                                ) : (
                                  <span>{line}</span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Summary Footer */}
                  <div className="pt-4 border-t border-white/[0.08] mt-4 flex items-center justify-between text-xs">
                    <span className="text-white/50">Total Points:</span>
                    <span className="font-bold font-mono text-white">
                      {descTab === 'freeform' ? freeformText.split('\n').filter(Boolean).length : descLines.filter(Boolean).length}
                    </span>
                  </div>
                </div>
              </div>

              {/* Modal Footer Bar */}
              <div className="px-6 py-4 bg-white/[0.02] border-t border-white/[0.08] flex items-center justify-between shrink-0 flex-wrap gap-3">
                <div className="flex items-center gap-2 text-xs text-white/50">
                  <kbd className="px-1.5 py-0.5 rounded bg-white/[0.08] text-white font-mono text-[10px]">↵ Enter</kbd>
                  <span>adds next point</span>
                  <span className="text-white/20">•</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-white/[0.08] text-white font-mono text-[10px]">⌘↵</kbd>
                  <span>saves</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingScopeIndex(null)}
                    className="h-10 px-4 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-xs font-semibold text-white/70 hover:text-white transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveDescriptionModal}
                    className="h-10 px-6 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white font-bold text-xs transition-all shadow-md flex items-center gap-2 cursor-pointer border-0"
                  >
                    <Save size={15} />
                    <span>Save &amp; Apply to Proposal</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── 7. Quotation Standards Modal (Universal SmartPicker) ── */}
      {quotationStandardScope !== null && (
        <SmartPicker
          isOpen={quotationStandardScope !== null}
          onClose={() => setQuotationStandardScope(null)}
          mode="modal"
          selection="single"
          title={
            quotationStandardScope === 'subject'
              ? 'Select Subject'
              : quotationStandardScope === 'salutation'
              ? 'Select Salutation'
              : 'Select Introduction'
          }
          icon={
            quotationStandardScope === 'subject' ? (
              <BookOpen size={18} />
            ) : quotationStandardScope === 'salutation' ? (
              <Mail size={18} />
            ) : (
              <FileText size={18} />
            )
          }
          placeholder={
            quotationStandardScope === 'subject'
              ? 'Search standard project titles...'
              : quotationStandardScope === 'salutation'
              ? 'Search standard salutations...'
              : 'Search standard introductions...'
          }
          source={(
            quotationStandardScope === 'subject'
              ? STANDARD_SUBJECTS_LIST
              : quotationStandardScope === 'salutation'
              ? STANDARD_SALUTATIONS_LIST
              : STANDARD_INTROS_LIST
          ).map((item) => ({
            id: item.id,
            title: item.title,
            description: item.subtitle,
            raw: item,
          }))}
          recentsKey={`standard_${quotationStandardScope}`}
          allowCustom={true}
          onCustomAdd={(val) => {
            if (!quotationStandardScope) return;
            if (quotationStandardScope === 'subject') {
              setForm(prev => ({ ...prev, subject: val }));
              toast.success(`Applied subject: ${val}`);
            } else if (quotationStandardScope === 'salutation') {
              setForm(prev => ({ ...prev, salutation: val }));
              toast.success(`Applied salutation: ${val}`);
            } else if (quotationStandardScope === 'introduction') {
              setForm(prev => ({ ...prev, introduction: val }));
              toast.success('Applied custom introduction');
            }
            setQuotationStandardScope(null);
          }}
          onSelect={(opt) => {
            const item = opt.raw || opt;
            handleSelectStandardItem(item);
          }}
        />
      )}

      {/* ── 9. Universal Print Modal ── */}
      {isPrintModalOpen && (
        <UniversalPrintModal
          isOpen={isPrintModalOpen}
          documentId={savedQuoteId || (isEdit && quoteId ? String(quoteId) : '')}
          documentNumber={form.ref_no}
          documentType="quotations"
          onClose={() => setIsPrintModalOpen(false)}
        />
      )}

      {/* ── 10. Redesigned Save Preset Template Modal — Pure Apple HIG, Borderless, Bold ── */}
      {isSaveTemplateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-2xl animate-fade-in">
          <div className="w-full max-w-md rounded-3xl bg-[#0F1420]/95 shadow-2xl p-6 sm:p-8 relative border-0 text-left">
            <button 
              type="button"
              onClick={() => setIsSaveTemplateModalOpen(false)} 
              className="absolute top-6 right-6 w-8 h-8 rounded-full bg-white/[0.06] text-white/50 hover:text-white hover:bg-white/[0.12] flex items-center justify-center transition-colors cursor-pointer border-0"
            >
              <X size={16} />
            </button>

            <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Save Preset Template
            </h3>
            <p className="text-xs text-white/50 mt-1 mb-6 leading-relaxed font-normal">
              Save your subject, salutation, introduction, scope of work, BOQ line items, terms &amp; conditions, and custom boxes for quick reuse.
            </p>
            
            <div className="space-y-2 mb-6">
              <label className="text-xs font-bold uppercase tracking-wider text-white/60 block">
                Template Preset Name <span className="text-rose-400">*</span>
              </label>
              <input 
                type="text" 
                placeholder="e.g. Standard Solar Proposal Preset" 
                value={templateNameInput} 
                onChange={e => setTemplateNameInput(e.target.value)} 
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSaveTemplatePreset();
                  }
                }}
                className="w-full h-12 px-4 rounded-xl bg-white/[0.06] text-sm text-white font-medium focus:bg-white/[0.09] focus:ring-2 focus:ring-[#4F8EF7]/40 outline-none transition-colors border-0 placeholder:text-white/30"
                autoFocus
              />
            </div>

            <div className="flex items-center justify-end">
              <button 
                type="button"
                onClick={handleSaveTemplatePreset}
                className="h-11 px-6 rounded-xl bg-[#4F8EF7] hover:bg-[#3B7BE8] text-white font-bold text-xs transition-all flex items-center gap-2 cursor-pointer shadow-lg shadow-[#4F8EF7]/25 border-0"
              >
                <BookmarkPlus size={16} />
                <span>Save Preset</span>
                <kbd className="hidden sm:inline-flex text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/20 text-white font-semibold">↵ Enter</kbd>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


export default function QuotationEditor() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A0E1A] flex items-center justify-center text-white/50">Loading editor...</div>}>
      <QuotationEditorContent />
    </Suspense>
  );
}
