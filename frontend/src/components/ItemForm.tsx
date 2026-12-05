"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Save,
  Package,
  Ruler,
  ShoppingBag,
  Tag,
  BadgePercent,
  Warehouse,
  Calculator,
  Box,
  Paperclip,
  CheckCircle2,
  AlertCircle,
  Upload,
  Trash2,
  ExternalLink,
  Sparkles,
  RefreshCw,
  Image as ImageIcon,
  FileText,
  DollarSign,
  ShieldCheck,
  Layers,
  Copy,
  Check,
  TrendingUp,
  Percent,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/api/client";

interface ItemFormProps {
  itemId?: string;
  isEdit?: boolean;
  initialName?: string;
  onSuccess?: (item: any) => void;
  onCancel?: () => void;
}

const ITEM_TYPES = [
  { id: "Product", label: "Product", desc: "Tangible physical goods" },
  { id: "Service", label: "Service", desc: "Billable labor or consulting" },
  { id: "Asset", label: "Asset", desc: "Capitalized internal equipment" },
  { id: "Consumable", label: "Consumable", desc: "Expensed operational supplies" },
];

const COMMON_UOMS = [
  "Pcs",
  "Nos",
  "Units",
  "Kgs",
  "Gms",
  "Mtrs",
  "Cms",
  "Mm",
  "Ft",
  "In",
  "Sqft",
  "Sqm",
  "Cu.m",
  "Box",
  "Set",
  "Pack",
  "Bundle",
  "Roll",
  "Dozen",
  "Carton",
  "Pair",
  "Ltr",
  "Ml",
  "Ton",
  "Quintal",
  "Bag",
  "Drum",
  "Can",
  "Coil",
  "Hr",
  "Day",
  "Job",
  "Lot",
  "Trip",
];

const GST_RATES = [
  { rate: 0, label: "0% (Exempt)", category: "Exempt 0%" },
  { rate: 5, label: "5% GST", category: "GST 5%" },
  { rate: 12, label: "12% GST", category: "GST 12%" },
  { rate: 18, label: "18% Standard", category: "GST 18%" },
  { rate: 28, label: "28% Luxury", category: "GST 28%" },
];

const WAREHOUSES = [
  "Main Warehouse",
  "Raw Materials Store",
  "Finished Goods Depot",
  "Service Center Hub",
  "Transit / Shipping Dock",
];

const COSTING_METHODS = [
  { id: "FIFO", label: "FIFO", desc: "First-In, First-Out" },
  { id: "Weighted Average", label: "Weighted Avg", desc: "Moving average cost" },
  { id: "Standard", label: "Standard Cost", desc: "Pre-set benchmark" },
];

const DEFAULT_CATEGORIES = [
  "General",
  "Electronics & Hardware",
  "IT & Networking",
  "Security Systems",
  "Office Supplies",
  "Tools & Machinery",
  "Raw Materials",
  "Maintenance Services",
  "Installation Services",
];

const DEFAULT_BRANDS = [
  "Vyavastha Enterprise",
  "Vyavastha Systems",
  "Generic / Standard",
  "OEM / Custom Specification",
  "Internal Fabrication",
  "Third Party Verified",
  "In-House Assembled",
];

interface AttachmentFile {
  name: string;
  url: string;
  size?: number;
  uploadedAt?: string;
}

type ViewFilter = "all" | "core" | "commercial" | "inventory";

export function ItemForm({ itemId, isEdit = false, initialName, onSuccess, onCancel }: ItemFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [viewFilter, setViewFilter] = useState<ViewFilter>("all");
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [copiedSku, setCopiedSku] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [form, setForm] = useState({
    sku: "",
    name: initialName || "",
    default_description: "",
    description_line1: "",
    description_line2: "",
    description_line3: "",
    description_line4: "",
    item_type: "Product",
    category: "General",
    sub_category: "",
    brand: "",
    model_number: "",
    hsn_sac_code: "",

    unit: "Pcs",
    purchase_uom: "Nos",
    sales_uom: "Pcs",
    conversion_factor: 1.0,
    barcode: "",
    pack_size: "",
    stock_warehouse: 0,
    opening_stock_value: 0,

    purchase_price: 0,
    default_supplier: "",
    min_order_qty: 1,
    lead_time_days: 0,
    purchase_tax_rate: 18.0,

    sales_price: 0,
    mrp: 0,
    sales_tax_rate: 18.0,
    discount_allowed: true,
    max_discount_pct: 0,
    price_list: "Standard",

    gst_applicable: true,
    gst_rate: 18.0,
    tax_category: "18% GST",
    itc_eligible: true,
    tds_tcs_applicable: false,

    warehouse: "Main Warehouse",
    storage_bin: "",
    min_stock_level: 0,
    max_stock_level: 0,
    reorder_level: 0,
    reorder_qty: 0,
    batch_tracking: false,
    serial_tracking: false,
    expiry_tracking: false,

    costing_method: "FIFO",
    standard_cost: 0,
    valuation_rate: 0,
    inventory_account: "Stock-in-Hand",
    sales_account: "Sales Revenue",
    purchase_account: "Purchase Expense",
    cogs_account: "Cost of Goods Sold",

    weight: 0,
    weight_uom: "kg",
    length: 0,
    width: 0,
    height: 0,
    dimensions_uom: "cm",
    color: "",
    size: "",
    material: "",
    manufacturer: "",

    image_url: "",
    attachments: [] as AttachmentFile[],
    is_active: true,
    remarks: "",
    scope_of_work: "",
  });

  // Load existing item
  useEffect(() => {
    if (isEdit && itemId) {
      setLoading(true);
      api.getProduct(itemId)
        .then((data: any) => {
          if (data) {
            let parsedAttachments: AttachmentFile[] = [];
            if (data.attachments) {
              try {
                parsedAttachments = typeof data.attachments === "string" 
                  ? JSON.parse(data.attachments) 
                  : data.attachments;
              } catch (e) {
                parsedAttachments = [];
              }
            }

            const structuredLines = [
              data.description_line_1,
              data.description_line_2,
              data.description_line_3,
              data.description_line_4,
            ].filter(Boolean);
            const rawDesc = data.default_description || data.description || structuredLines.join("\n");
            const descLines = rawDesc.split("\n");

            setForm({
              sku: data.sku || "",
              name: data.name || data.item_name || "",
              default_description: rawDesc,
              description_line1: data.description_line_1 || descLines[0] || "",
              description_line2: data.description_line_2 || descLines[1] || "",
              description_line3: data.description_line_3 || descLines[2] || "",
              description_line4: data.description_line_4 || descLines[3] || "",
              item_type:
                data.item_type === "SERVICES"
                  ? "Service"
                  : data.item_type === "GOODS"
                  ? "Product"
                  : data.item_type || "Product",
              category: data.category || "General",
              sub_category: data.sub_category || "",
              brand: data.brand || "",
              model_number: data.model_number || "",
              hsn_sac_code: data.hsn_sac || data.hsn_sac_code || "",

              unit: data.unit || data.uom || "Pcs",
              purchase_uom: data.purchase_uom || "Nos",
              sales_uom: data.sales_uom || data.unit || "Pcs",
              conversion_factor: data.conversion_factor !== undefined ? Number(data.conversion_factor) : 1.0,
              barcode: data.barcode || "",
              pack_size: data.pack_size || "",
              stock_warehouse: Number(data.current_stock ?? data.stock_warehouse ?? data.opening_qty ?? 0),
              opening_stock_value: Number(data.opening_stock_value ?? 0),

              purchase_price: Number(data.purchase_price ?? 0),
              default_supplier: data.default_supplier || "",
              min_order_qty: Number(data.min_order_qty ?? 1),
              lead_time_days: Number(data.lead_time_days ?? 0),
              purchase_tax_rate: Number(data.purchase_tax_rate ?? 18.0),

              sales_price: Number(data.selling_price ?? data.sales_price ?? data.default_unit_price ?? 0),
              mrp: Number(data.mrp ?? 0),
              sales_tax_rate: Number(data.sales_tax_rate ?? 18.0),
              discount_allowed: data.discount_allowed !== undefined ? Boolean(data.discount_allowed) : true,
              max_discount_pct: Number(data.max_discount_pct ?? 0),
              price_list: data.price_list || "Standard",

              gst_applicable: data.gst_applicable !== undefined ? Boolean(data.gst_applicable) : true,
              gst_rate: Number(data.gst_rate ?? 18.0),
              tax_category: data.tax_category || "18% GST",
              itc_eligible: data.itc_eligible !== undefined ? Boolean(data.itc_eligible) : true,
              tds_tcs_applicable: Boolean(data.tds_tcs_applicable),

              warehouse: data.warehouse || "Main Warehouse",
              storage_bin: data.storage_bin || "",
              min_stock_level: Number(data.min_stock_level ?? 0),
              max_stock_level: Number(data.max_stock_level ?? 0),
              reorder_level: Number(data.reorder_level ?? 0),
              reorder_qty: Number(data.reorder_qty ?? 0),
              batch_tracking: Boolean(data.batch_tracking),
              serial_tracking: Boolean(data.serial_tracking),
              expiry_tracking: Boolean(data.expiry_tracking),

              costing_method: data.costing_method || "FIFO",
              standard_cost: Number(data.standard_cost ?? 0),
              valuation_rate: Number(data.valuation_rate ?? 0),
              inventory_account: data.inventory_account || "Stock-in-Hand",
              sales_account: data.sales_account || "Sales Revenue",
              purchase_account: data.purchase_account || "Purchase Expense",
              cogs_account: data.cogs_account || "Cost of Goods Sold",

              weight: Number(data.weight ?? 0),
              weight_uom: data.weight_uom || "kg",
              length: Number(data.length ?? 0),
              width: Number(data.width ?? 0),
              height: Number(data.height ?? 0),
              dimensions_uom: data.dimensions_uom || "cm",
              color: data.color || "",
              size: data.size || "",
              material: data.material || "",
              manufacturer: data.manufacturer || "",

              image_url: data.image_url || "",
              attachments: parsedAttachments,
              is_active: data.is_active !== undefined ? Boolean(data.is_active) : true,
              remarks: data.remarks || "",
              scope_of_work: data.scope_of_work || "",
            });
          }
        })
        .catch((err) => {
          console.error(err);
          toast.error("Failed to load item master details");
        })
        .finally(() => setLoading(false));
    }
  }, [itemId, isEdit]);

  const [existingProducts, setExistingProducts] = useState<any[]>([]);

  // Sequential SKU generator (e.g. ITM-0001, SRV-0001, AST-0001, CON-0001)
  const computeNextSku = (type = form.item_type, products = existingProducts) => {
    const prefix = type === "Service" ? "SRV" : type === "Asset" ? "AST" : type === "Consumable" ? "CON" : "ITM";
    let maxNum = 0;
    (products || []).forEach((p: any) => {
      const code = String(p.sku || p.search_code || "").trim();
      const match = code.match(new RegExp(`^${prefix}[-_]?0*(\\d+)$`, "i"));
      if (match) {
        const val = parseInt(match[1], 10);
        if (!isNaN(val) && val > maxNum) {
          maxNum = val;
        }
      }
    });
    return `${prefix}-${String(maxNum + 1).padStart(4, "0")}`;
  };

  // Fetch catalog on mount to guarantee non-colliding sequential SKUs
  useEffect(() => {
    if (!isEdit) {
      api.getProducts()
        .then((data: any) => {
          const list = Array.isArray(data) ? data : (data?.items || data?.results || []);
          setExistingProducts(list);
          setForm(prev => {
            if (!prev.sku || prev.sku.startsWith("ITM-") || prev.sku.startsWith("SRV-") || prev.sku.startsWith("AST-") || prev.sku.startsWith("CON-")) {
              return { ...prev, sku: computeNextSku(prev.item_type, list) };
            }
            return prev;
          });
        })
        .catch(() => {
          setForm(prev => {
            if (!prev.sku) {
              return { ...prev, sku: computeNextSku(prev.item_type, []) };
            }
            return prev;
          });
        });
    }
  }, [isEdit]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    let finalValue: any = value;
    if (type === "number") {
      finalValue = value === "" ? 0 : parseFloat(value);
    }
    setForm((prev) => {
      const updated = { ...prev, [name]: finalValue };

      // Auto-compute stock value
      if (name === "stock_warehouse" || name === "purchase_price") {
        const qty = name === "stock_warehouse" ? Number(finalValue) : prev.stock_warehouse;
        const rate = name === "purchase_price" ? Number(finalValue) : prev.purchase_price;
        if (prev.opening_stock_value === 0 || prev.opening_stock_value === prev.stock_warehouse * prev.purchase_price) {
          updated.opening_stock_value = Number((qty * rate).toFixed(2));
        }
      }

      return updated;
    });
  };

  const handleToggle = (key: string) => {
    setForm((prev: any) => ({ ...prev, [key]: !prev[key] }));
  };

  // Image Upload handler
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file (PNG, JPG, WebP)");
      return;
    }

    setUploadingImage(true);
    try {
      const res = await api.uploadProductImage(file);
      if (res && res.url) {
        setForm(prev => ({ ...prev, image_url: res.url }));
        toast.success("Item image updated");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to upload image");
    } finally {
      setUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  // Document Upload handler
  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingDoc(true);
    try {
      const res = await api.uploadProductDocument(file);
      if (res && res.url) {
        const newAttachment: AttachmentFile = {
          name: res.name || file.name,
          url: res.url,
          size: res.size || file.size,
          uploadedAt: new Date().toISOString(),
        };
        setForm(prev => ({
          ...prev,
          attachments: [...prev.attachments, newAttachment],
        }));
        toast.success("Document attached");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to upload document");
    } finally {
      setUploadingDoc(false);
      if (docInputRef.current) docInputRef.current.value = "";
    }
  };

  const removeAttachment = (index: number) => {
    setForm(prev => ({
      ...prev,
      attachments: prev.attachments.filter((_, i) => i !== index),
    }));
  };

  // Profit Margin & Metrics calculation
  const marginMetrics = useMemo(() => {
    const sp = Number(form.sales_price) || 0;
    const pp = Number(form.purchase_price) || 0;
    const diff = sp - pp;
    const pct = sp > 0 ? (diff / sp) * 100 : 0;
    return {
      diff: diff.toFixed(2),
      pct: pct.toFixed(1),
      isPositive: diff >= 0,
    };
  }, [form.sales_price, form.purchase_price]);

  // Validation
  const validateForm = (): boolean => {
    // Item Code / SKU is optional/auto-generated, no manual error block
    if (!form.name.trim()) {
      toast.error("Item Name is required");
      return false;
    }
    if (!form.item_type) {
      toast.error("Item Type is required");
      return false;
    }
    if (!form.category.trim()) {
      toast.error("Category is required");
      return false;
    }
    if (!form.unit) {
      toast.error("Base Unit of Measure (UOM) is required");
      return false;
    }
    if (form.gst_applicable && !form.hsn_sac_code.trim()) {
      toast.error("HSN/SAC Code is required when GST is applicable");
      return false;
    }
    if (!form.warehouse.trim()) {
      toast.error("Primary Warehouse is required");
      return false;
    }
    if (!form.inventory_account.trim() || !form.sales_account.trim() || !form.purchase_account.trim()) {
      toast.error("GL Accounts (Inventory, Sales, Purchase) are required");
      return false;
    }
    return true;
  };

  // Save handler
  const handleSave = async () => {
    if (!validateForm()) return;

    setSaving(true);
    try {
      const assignedSku = form.sku.trim() || computeNextSku(form.item_type, existingProducts);
      const combinedDesc = [
        form.description_line1,
        form.description_line2,
        form.description_line3,
        form.description_line4,
      ].filter(l => Boolean(l && l.trim())).join("\n");

      const payload = {
        ...form,
        sku: assignedSku,
        hsn_sac: form.hsn_sac_code.trim(),
        selling_price: form.sales_price,
        initial_stock: form.stock_warehouse,
        item_type: form.item_type === "Service" ? "SERVICES" : (form.item_type === "Product" ? "GOODS" : form.item_type),
        default_description: combinedDesc,
        description: combinedDesc,
        attachments: JSON.stringify(form.attachments),
        default_unit_price: form.sales_price,
      };

      let result;
      if (isEdit && itemId) {
        result = await api.updateProduct(itemId, payload);
        toast.success("Item Master updated successfully");
      } else {
        result = await api.createProduct(payload);
        toast.success("Item Master created successfully");
      }

      await queryClient.invalidateQueries({ queryKey: ["products"] });
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("vyavastha-catalog-changed", {
            detail: { entity: "item", action: isEdit ? "update" : "create", item: result },
          })
        );
      }

      if (onSuccess) {
        onSuccess(result);
      } else {
        router.push("/items");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to save Item Master");
    } finally {
      setSaving(false);
    }
  };

  // Keyboard shortcut: Cmd/Ctrl + S
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [form]);

  const copySkuToClipboard = () => {
    if (form.sku) {
      navigator.clipboard.writeText(form.sku);
      setCopiedSku(true);
      setTimeout(() => setCopiedSku(false), 1500);
      toast.success("SKU copied to clipboard");
    }
  };

  const inputClass = "w-full bg-white/[0.06] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-white text-sm focus:outline-none focus:border-[#4F8EF7] placeholder:text-white/25 transition-all";
  const labelClass = "text-xs font-semibold text-white/70 mb-1.5 block";
  const sectionHeaderClass = "flex items-center justify-between border-b border-white/[0.08] pb-3 mb-5";

  if (loading) {
    return (
      <div className="w-full h-96 flex flex-col justify-center items-center">
        <RefreshCw className="w-8 h-8 text-[#4F8EF7] animate-spin mb-3" />
        <p className="text-white/50 text-xs font-medium">Loading Item Master details...</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 font-sans">
      
      {/* ── Top Master Header ────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
        
        {/* Left: Back & Title */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => onCancel ? onCancel() : router.push("/items")}
            className="w-10 h-10 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center text-white/70 hover:text-white transition-colors cursor-pointer shrink-0"
            title="Return to Product Catalog"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#4F8EF7]">
                ERP Master • Catalog
              </span>
              <span className="text-white/20">•</span>
              <span className="text-xs text-white/50 font-mono">
                {form.sku || "UNASSIGNED SKU"}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <span>{form.name ? form.name : isEdit ? "Edit Item Master" : "New Item Master"}</span>
              <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${
                form.item_type === "Product" ? "bg-blue-500/10 border-blue-500/30 text-blue-400" :
                form.item_type === "Service" ? "bg-purple-500/10 border-purple-500/30 text-purple-400" :
                form.item_type === "Asset" ? "bg-amber-500/10 border-amber-500/30 text-amber-400" :
                "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
              }`}>
                {form.item_type}
              </span>
            </h1>
          </div>
        </div>

        {/* Right: Active Toggle & Actions */}
        <div className="flex items-center gap-3 self-end sm:self-auto">
          <FormRatingBadge context="item" />
          {/* Active Status Switch */}
          <div className="flex items-center gap-2 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-1.5">
            <span className="text-xs font-medium text-white/50">Status:</span>
            <button
              type="button"
              onClick={() => handleToggle("is_active")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                form.is_active
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-red-500/20 text-red-300 border border-red-500/40"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${form.is_active ? "bg-emerald-400" : "bg-red-400"}`} />
              {form.is_active ? "Active" : "Inactive"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onCancel ? onCancel() : router.push("/items")}
            className="px-4 py-2 rounded-xl border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] text-white/80 hover:text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 bg-[#4F8EF7] hover:bg-[#3B7BE5] active:scale-[0.98] text-white font-bold rounded-xl text-xs sm:text-sm cursor-pointer flex items-center gap-2 shadow-lg shadow-[#4F8EF7]/20 transition-all disabled:opacity-50"
          >
            <Save size={16} />
            <span>{saving ? "Saving..." : "Save Master"}</span>
            <span className="hidden md:inline-block text-[10px] opacity-60 bg-black/20 px-1.5 py-0.5 rounded ml-1">⌘S</span>
          </button>
        </div>
      </div>

      {/* ── View Filter Segmented Pill Bar ────────────────────────────── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/[0.08] p-1 rounded-xl">
          {[
            { id: "all", label: "All Sections (Continuous Canvas)" },
            { id: "core", label: "1. Core & Physical Specs" },
            { id: "commercial", label: "2. Pricing, Tax & Supply" },
            { id: "inventory", label: "3. Warehouse & Accounting" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewFilter(tab.id as ViewFilter)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                viewFilter === tab.id
                  ? "bg-[#4F8EF7] text-white shadow-sm"
                  : "text-white/60 hover:text-white hover:bg-white/[0.04]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-white/40">
          <span className="flex items-center gap-1">
            <span className="text-[#4F8EF7]">*</span> Required fields
          </span>
          <span>•</span>
          <span>Automatic Profit Margin Engine</span>
        </div>
      </div>

      {/* ── 2-Column Responsive Pro Layout ─────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* ── Left Column: Live Inspector & Summary Card (4 cols) ─────── */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
          
          {/* Visual Identity & Thumbnail Card */}
          <div className="bg-[#15151F] border border-[#242436] rounded-2xl p-5 shadow-[0_4px_24px_rgba(0,0,0,0.35)] space-y-4">
            <input
              type="file"
              ref={imageInputRef}
              onChange={handleImageUpload}
              accept="image/*"
              className="hidden"
            />

            {form.image_url ? (
              <div className="relative group rounded-xl overflow-hidden border border-white/[0.1] bg-black/40 h-52 flex items-center justify-center">
                <img
                  src={form.image_url}
                  alt={form.name}
                  className="w-full h-full object-contain p-3"
                />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white text-xs font-semibold cursor-pointer"
                  >
                    Change Image
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm(prev => ({ ...prev, image_url: "" }))}
                    className="p-1.5 rounded-lg bg-red-500/30 hover:bg-red-500/50 text-red-200 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => imageInputRef.current?.click()}
                className="border-2 border-dashed border-white/[0.1] hover:border-[#4F8EF7]/50 rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-[#1A1A28]/50 hover:bg-[#1A1A28]"
              >
                <div className="w-10 h-10 rounded-xl bg-white/[0.04] flex items-center justify-center text-white/50 mb-2">
                  <ImageIcon size={20} />
                </div>
                <p className="text-xs font-semibold text-white/80">
                  {uploadingImage ? "Uploading Image..." : "Click to upload item image"}
                </p>
                <p className="text-[10px] text-white/40 mt-0.5">PNG, JPG, WebP catalog thumbnail</p>
              </div>
            )}

            {/* SKU and Copy Pill */}
            <div className="flex items-center justify-between bg-[#1A1A28] border border-white/[0.06] px-3.5 py-2.5 rounded-xl">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#7B7B8E] block tracking-wider">SKU / Item Code</span>
                <span className="font-mono text-sm font-bold text-[#EEEEF0] tracking-wide">{form.sku || "UNASSIGNED"}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={copySkuToClipboard}
                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white/60 hover:text-white transition-colors cursor-pointer"
                  title="Copy SKU"
                >
                  {copiedSku ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = computeNextSku(form.item_type, existingProducts);
                    setForm(prev => ({ ...prev, sku: next }));
                    toast.success(`Generated sequential SKU: ${next}`);
                  }}
                  className="p-1.5 rounded-lg bg-[#4F8EF7]/10 hover:bg-[#4F8EF7]/20 text-[#4F8EF7] transition-colors cursor-pointer"
                  title="Generate Sequential SKU"
                >
                  <Sparkles size={14} />
                </button>
              </div>
            </div>

            {/* Live Commercial Metrics Widget */}
            <div className="border-t border-white/[0.08] pt-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#7B7B8E] font-medium">Selling Price:</span>
                <span className="font-mono font-bold text-[#EEEEF0] text-sm">₹{Number(form.sales_price).toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#7B7B8E] font-medium">Purchase Cost:</span>
                <span className="font-mono font-semibold text-white/70">₹{Number(form.purchase_price).toFixed(2)}</span>
              </div>

              {/* Gross Margin Bar */}
              <div className="bg-[#1A1A28] border border-white/[0.06] p-3 rounded-xl">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-white/60 flex items-center gap-1 font-medium">
                    <TrendingUp size={13} className="text-emerald-400" /> Gross Profit Margin
                  </span>
                  <span className={`font-bold font-mono ${marginMetrics.isPositive ? "text-emerald-400" : "text-rose-400"}`}>
                    ₹{marginMetrics.diff} ({marginMetrics.pct}%)
                  </span>
                </div>
                <div className="w-full bg-white/[0.08] h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${marginMetrics.isPositive ? "bg-emerald-500" : "bg-rose-500"}`}
                    style={{ width: `${Math.min(100, Math.max(0, Number(marginMetrics.pct)))}%` }}
                  />
                </div>
              </div>

              {/* Stock and Tax Pills */}
              <div className="grid grid-cols-2 gap-2.5 pt-1 text-[11px]">
                <div className="bg-[#1A1A28] border border-white/[0.06] p-2.5 rounded-xl flex flex-col justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#7B7B8E] block">Stock on Hand</span>
                  <span className="font-mono font-bold text-[#EEEEF0] mt-1 block truncate">{form.stock_warehouse} {form.unit}</span>
                </div>
                <div className="bg-[#1A1A28] border border-white/[0.06] p-2.5 rounded-xl flex flex-col justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#7B7B8E] block">Tax / HSN</span>
                  <span className="font-mono font-bold text-[#EEEEF0] mt-1 block truncate">{form.gst_rate}% • {form.hsn_sac_code || "—"}</span>
                </div>
              </div>
            </div>

          </div>

          {/* Quick Navigator / Checklist */}
          {(() => {
            const complianceItems = [
              { label: "Basic Information", complete: Boolean(form.name && form.sku && form.category) },
              { label: "HSN / SAC & GST Slab", complete: Boolean(!form.gst_applicable || form.hsn_sac_code) },
              { label: "Warehouse & UOM Assigned", complete: Boolean(form.warehouse && form.unit) },
              { label: "General Ledger Accounts", complete: Boolean(form.inventory_account && form.sales_account && form.purchase_account) },
            ];
            const compCount = complianceItems.filter(i => i.complete).length;
            const compPct = Math.round((compCount / complianceItems.length) * 100);

            return (
              <div className="bg-[#15151F] border border-[#242436] rounded-2xl p-4 shadow-[0_4px_24px_rgba(0,0,0,0.35)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#7B7B8E]">
                    Master Compliance Status
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    compCount === complianceItems.length
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : "bg-[#4F8EF7]/15 text-[#4F8EF7] border-[#4F8EF7]/30"
                  }`}>
                    {compCount} of {complianceItems.length} Done
                  </span>
                </div>

                <div className="w-full h-1.5 bg-[#1A1A28] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#4F8EF7] to-emerald-400 rounded-full transition-all duration-300"
                    style={{ width: `${compPct}%` }}
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  {complianceItems.map((item, i) => (
                    <div
                      key={i}
                      className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                        item.complete
                          ? "bg-emerald-500/[0.04] border-emerald-500/20 text-[#EEEEF0]"
                          : "bg-[#1A1A28] border-white/[0.04] text-[#7B7B8E]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.complete ? (
                          <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle size={15} className="text-amber-400/80 shrink-0" />
                        )}
                        <span className={`text-xs truncate ${item.complete ? "font-medium text-[#EEEEF0]" : "text-[#7B7B8E]"}`}>
                          {item.label}
                        </span>
                      </div>

                      {item.complete ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 shrink-0">
                          Complete
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
                          Pending
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

        </div>

        {/* ── Right Column: Dense Master Input Canvas (8 cols) ────────── */}
        <div className="lg:col-span-8 space-y-6">

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 1: CORE IDENTIFICATION & CLASSIFICATION
             ═══════════════════════════════════════════════════════════════ */}
          {(viewFilter === "all" || viewFilter === "core") && (
            <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-6 shadow-sm space-y-5">
              <div className={sectionHeaderClass}>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-tight uppercase">1. Item Identification & Classification</h2>
                  <p className="text-xs text-white/50 mt-0.5">Primary taxonomy, SKU identifier, and Indian statutory HSN code</p>
                </div>
                <span className="text-[10px] font-mono text-[#4F8EF7] bg-[#4F8EF7]/10 px-2.5 py-1 rounded-lg border border-[#4F8EF7]/20">
                  Mandatory
                </span>
              </div>

              {/* Item Type 4-Card Selector */}
              <div>
                <label className={labelClass}>Item Type <span className="text-[#4F8EF7]">*</span></label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ITEM_TYPES.map((type) => {
                    const isSelected = form.item_type === type.id;
                    return (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => {
                          setForm(prev => {
                            const isAutoSku = !prev.sku ||
                              prev.sku.startsWith("ITM-") ||
                              prev.sku.startsWith("SRV-") ||
                              prev.sku.startsWith("AST-") ||
                              prev.sku.startsWith("CON-");
                            return {
                              ...prev,
                              item_type: type.id,
                              sku: isAutoSku ? computeNextSku(type.id, existingProducts) : prev.sku,
                            };
                          });
                        }}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#4F8EF7]/15 border-[#4F8EF7] text-white shadow-sm"
                            : "bg-white/[0.02] border-white/[0.06] text-white/70 hover:bg-white/[0.05] hover:text-white"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold">{type.label}</span>
                          {isSelected && <CheckCircle2 size={14} className="text-[#4F8EF7]" />}
                        </div>
                        <p className="text-[10px] text-white/40 mt-0.5 leading-snug">{type.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Item Code & Name */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-white/70">Item Code / SKU</label>
                    <span className="text-[10px] font-mono text-[#4F8EF7] bg-[#4F8EF7]/10 px-1.5 py-0.5 rounded">Auto-Assigned</span>
                  </div>
                  <input
                    type="text"
                    name="sku"
                    value={form.sku}
                    onChange={handleInputChange}
                    placeholder="Auto-generated if empty (e.g. ITM-0001)"
                    className={`${inputClass} font-mono uppercase`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-white/70">Item Name <span className="text-[#4F8EF7]">*</span></label>
                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${form.name.length >= 95 ? "bg-amber-500/20 text-amber-300" : "bg-white/[0.05] text-white/40"}`}>
                      {form.name.length} / 100 max
                    </span>
                  </div>
                  <input
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleInputChange}
                    maxLength={100}
                    placeholder="e.g. 5MP Dome Outdoor CCTV Camera (Max 100 chars)"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Category, Sub-Category, Brand, Model */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className={labelClass}>Category <span className="text-[#4F8EF7]">*</span></label>
                  <input
                    type="text"
                    name="category"
                    list="category-datalist"
                    value={form.category}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                  <datalist id="category-datalist">
                    {DEFAULT_CATEGORIES.map(c => <option key={c} value={c} />)}
                  </datalist>
                </div>
                <div>
                  <label className={labelClass}>Sub-Category</label>
                  <input
                    type="text"
                    name="sub_category"
                    value={form.sub_category}
                    onChange={handleInputChange}
                    placeholder="e.g. Surveillance"
                    className={inputClass}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-white/70">Brand / Make</label>
                    <span className="text-[10px] text-white/40">Optional</span>
                  </div>
                  <input
                    type="text"
                    name="brand"
                    list="brand-datalist"
                    value={form.brand}
                    onChange={handleInputChange}
                    placeholder="e.g. Vyavastha Systems"
                    className={inputClass}
                  />
                  <datalist id="brand-datalist">
                    {DEFAULT_BRANDS.map(b => <option key={b} value={b} />)}
                  </datalist>
                </div>
                <div>
                  <label className={labelClass}>Model / Part No.</label>
                  <input
                    type="text"
                    name="model_number"
                    value={form.model_number}
                    onChange={handleInputChange}
                    placeholder="e.g. VY-CCTV-2026"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              {/* Statutory HSN Code & 4-Line ERP Description */}
              <div className="space-y-4 pt-1">
                <div>
                  <label className={labelClass}>HSN / SAC Code <span className="text-[#4F8EF7]">*</span></label>
                  <input
                    type="text"
                    name="hsn_sac_code"
                    value={form.hsn_sac_code}
                    onChange={handleInputChange}
                    placeholder="e.g. 85258900"
                    maxLength={10}
                    className={`${inputClass} font-mono max-w-sm`}
                  />
                </div>

                {/* 4-Line Description Inputs */}
                <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.05]">
                    <div>
                      <h3 className="text-xs font-bold text-white/80 uppercase tracking-wider">Item Description (4-Line ERP Format)</h3>
                      <p className="text-[10px] text-white/40 mt-0.5">Prints on Quotation & Invoice lines in structured format</p>
                    </div>
                    <span className="text-[10px] text-[#4F8EF7] font-mono bg-[#4F8EF7]/10 px-2 py-0.5 rounded border border-[#4F8EF7]/20">
                      Standard
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    <div>
                      <label className="text-[11px] font-medium text-white/60 mb-1 block">Line 1: Core Specification / Primary Title</label>
                      <input
                        type="text"
                        name="description_line1"
                        value={form.description_line1}
                        onChange={handleInputChange}
                        placeholder="e.g. 5MP Full HD Ultra-Low Light Imaging Sensor..."
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-white/60 mb-1 block">Line 2: Technical Attributes & Specifications</label>
                      <input
                        type="text"
                        name="description_line2"
                        value={form.description_line2}
                        onChange={handleInputChange}
                        placeholder="e.g. IP67 Weatherproof metallic housing, PoE 802.3af support..."
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-white/60 mb-1 block">Line 3: Standard Accessories / Scope of Supply</label>
                      <input
                        type="text"
                        name="description_line3"
                        value={form.description_line3}
                        onChange={handleInputChange}
                        placeholder="e.g. Included mounting bracket, waterproof RJ45 connector cap..."
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-white/60 mb-1 block">Line 4: Warranty & Statutory Compliance</label>
                      <input
                        type="text"
                        name="description_line4"
                        value={form.description_line4}
                        onChange={handleInputChange}
                        placeholder="e.g. 24 Months OEM warranty, BIS certified, CE compliance..."
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 2: UNITS, MEASUREMENTS & PHYSICAL ATTRIBUTES
             ═══════════════════════════════════════════════════════════════ */}
          {(viewFilter === "all" || viewFilter === "core") && (
            <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-6 shadow-sm space-y-5">
              <div className={sectionHeaderClass}>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-tight uppercase">2. Units, Quantities & Physical Dimensions</h2>
                  <p className="text-xs text-white/50 mt-0.5">Measurement units, conversion factors, packaging, and physical shipping weights</p>
                </div>
              </div>

              {/* Units & Conversion */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className={labelClass}>Base UOM <span className="text-[#4F8EF7]">*</span></label>
                  <select
                    name="unit"
                    value={form.unit}
                    onChange={handleInputChange}
                    className={inputClass}
                  >
                    {COMMON_UOMS.map(u => (
                      <option key={u} value={u} className="bg-[#111625] text-white">{u}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Purchase UOM</label>
                  <select
                    name="purchase_uom"
                    value={form.purchase_uom}
                    onChange={handleInputChange}
                    className={inputClass}
                  >
                    {COMMON_UOMS.map(u => (
                      <option key={u} value={u} className="bg-[#111625] text-white">{u}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Sales UOM</label>
                  <select
                    name="sales_uom"
                    value={form.sales_uom}
                    onChange={handleInputChange}
                    className={inputClass}
                  >
                    {COMMON_UOMS.map(u => (
                      <option key={u} value={u} className="bg-[#111625] text-white">{u}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Conversion Factor</label>
                  <input
                    type="number"
                    step="any"
                    name="conversion_factor"
                    value={form.conversion_factor}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Barcode, Pack, Stock & Stock Value */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className={labelClass}>Barcode / EAN</label>
                  <input
                    type="text"
                    name="barcode"
                    value={form.barcode}
                    onChange={handleInputChange}
                    placeholder="e.g. 8901234567"
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Pack Size</label>
                  <input
                    type="text"
                    name="pack_size"
                    value={form.pack_size}
                    onChange={handleInputChange}
                    placeholder="e.g. Box of 10"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Opening Quantity</label>
                  <input
                    type="number"
                    name="stock_warehouse"
                    value={form.stock_warehouse}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Opening Stock Value (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="opening_stock_value"
                    value={form.opening_stock_value}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Physical Dimensions */}
              <div className="border-t border-white/[0.08] pt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 block mb-3">
                  Physical Specifications & Shipping Dimensions
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label className={labelClass}>Weight ({form.weight_uom})</label>
                    <input
                      type="number"
                      step="any"
                      name="weight"
                      value={form.weight}
                      onChange={handleInputChange}
                      placeholder="0.00"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Dimensions (L × W × H)</label>
                    <div className="grid grid-cols-3 gap-1">
                      <input
                        type="number"
                        name="length"
                        value={form.length}
                        onChange={handleInputChange}
                        placeholder="L"
                        className="bg-white/[0.06] border border-white/[0.1] rounded-lg p-2 text-xs text-center text-white"
                      />
                      <input
                        type="number"
                        name="width"
                        value={form.width}
                        onChange={handleInputChange}
                        placeholder="W"
                        className="bg-white/[0.06] border border-white/[0.1] rounded-lg p-2 text-xs text-center text-white"
                      />
                      <input
                        type="number"
                        name="height"
                        value={form.height}
                        onChange={handleInputChange}
                        placeholder="H"
                        className="bg-white/[0.06] border border-white/[0.1] rounded-lg p-2 text-xs text-center text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Color / Material</label>
                    <input
                      type="text"
                      name="color"
                      value={form.color}
                      onChange={handleInputChange}
                      placeholder="e.g. White / Aluminum"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Manufacturer</label>
                    <input
                      type="text"
                      name="manufacturer"
                      value={form.manufacturer}
                      onChange={handleInputChange}
                      placeholder="e.g. Hikvision Digital"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 3: PRICING, COMMERCIALS & TAXATION
             ═══════════════════════════════════════════════════════════════ */}
          {(viewFilter === "all" || viewFilter === "commercial") && (
            <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-6 shadow-sm space-y-5">
              <div className={sectionHeaderClass}>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-tight uppercase">3. Pricing, Commercials & GST Compliance</h2>
                  <p className="text-xs text-white/50 mt-0.5">Sales pricing, procurement costs, discounts, and Indian GST statutory slabs</p>
                </div>
              </div>

              {/* Pricing Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className={labelClass}>Sales Price (₹) <span className="text-[#4F8EF7]">*</span></label>
                  <input
                    type="number"
                    step="0.01"
                    name="sales_price"
                    value={form.sales_price}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>M.R.P. (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="mrp"
                    value={form.mrp}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Purchase Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="purchase_price"
                    value={form.purchase_price}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Price List Tier</label>
                  <select
                    name="price_list"
                    value={form.price_list}
                    onChange={handleInputChange}
                    className={inputClass}
                  >
                    <option value="Standard" className="bg-[#111625]">Standard Price List</option>
                    <option value="Wholesale" className="bg-[#111625]">Wholesale / B2B</option>
                    <option value="Retail" className="bg-[#111625]">Retail / B2C</option>
                    <option value="Dealer" className="bg-[#111625]">Authorized Dealer</option>
                  </select>
                </div>
              </div>

              {/* Procurement Defaults */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Default Supplier / Vendor</label>
                  <input
                    type="text"
                    name="default_supplier"
                    value={form.default_supplier}
                    onChange={handleInputChange}
                    placeholder="e.g. Ingram Micro India"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Minimum Order Qty (MOQ)</label>
                  <input
                    type="number"
                    name="min_order_qty"
                    value={form.min_order_qty}
                    onChange={handleInputChange}
                    min={1}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Procurement Lead Time (Days)</label>
                  <input
                    type="number"
                    name="lead_time_days"
                    value={form.lead_time_days}
                    onChange={handleInputChange}
                    placeholder="e.g. 5"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* GST Slab Pill Selector */}
              <div className="border-t border-white/[0.08] pt-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 block">
                    GST Rate Slab (India Statutory) <span className="text-[#4F8EF7]">*</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-white/50">GST Applicable:</span>
                    <button
                      type="button"
                      onClick={() => handleToggle("gst_applicable")}
                      className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                        form.gst_applicable ? "bg-[#4F8EF7]" : "bg-white/[0.15]"
                      }`}
                    >
                      <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${form.gst_applicable ? "translate-x-4" : "translate-x-0"}`} />
                    </button>
                  </div>
                </div>

                {form.gst_applicable && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {GST_RATES.map((slab) => {
                      const isSelected = form.gst_rate === slab.rate;
                      return (
                        <button
                          key={slab.rate}
                          type="button"
                          onClick={() => {
                            setForm(prev => ({
                              ...prev,
                              gst_rate: slab.rate,
                              tax_category: slab.category,
                              sales_tax_rate: slab.rate,
                              purchase_tax_rate: slab.rate,
                            }));
                          }}
                          className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                            isSelected
                              ? "bg-[#4F8EF7]/15 border-[#4F8EF7] text-white shadow-sm"
                              : "bg-white/[0.02] border-white/[0.06] text-white/70 hover:bg-white/[0.05] hover:text-white"
                          }`}
                        >
                          <span className="text-xs font-bold block">{slab.label}</span>
                          <span className="text-[9px] text-white/40 block mt-0.5">{slab.category}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Tax Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <div>
                    <span className="text-xs font-semibold text-white block">ITC Eligible</span>
                    <span className="text-[10px] text-white/40">Input Tax Credit claim</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggle("itc_eligible")}
                    className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                      form.itc_eligible ? "bg-emerald-500" : "bg-white/[0.15]"
                    }`}
                  >
                    <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${form.itc_eligible ? "translate-x-4" : "translate-x-0"}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <div>
                    <span className="text-xs font-semibold text-white block">Discount Allowed</span>
                    <span className="text-[10px] text-white/40">Quotations discount</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggle("discount_allowed")}
                    className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                      form.discount_allowed ? "bg-[#4F8EF7]" : "bg-white/[0.15]"
                    }`}
                  >
                    <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${form.discount_allowed ? "translate-x-4" : "translate-x-0"}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <div>
                    <span className="text-xs font-semibold text-white block">TDS / TCS</span>
                    <span className="text-[10px] text-white/40">Withholding Tax 194Q</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggle("tds_tcs_applicable")}
                    className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                      form.tds_tcs_applicable ? "bg-[#4F8EF7]" : "bg-white/[0.15]"
                    }`}
                  >
                    <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${form.tds_tcs_applicable ? "translate-x-4" : "translate-x-0"}`} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              SECTION 4: WAREHOUSE, TRACEABILITY & ACCOUNTING
             ═══════════════════════════════════════════════════════════════ */}
          {(viewFilter === "all" || viewFilter === "inventory") && (
            <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-6 shadow-sm space-y-5">
              <div className={sectionHeaderClass}>
                <div>
                  <h2 className="text-sm font-bold text-white tracking-tight uppercase">4. Warehouse Allocation, Traceability & GL Accounts</h2>
                  <p className="text-xs text-white/50 mt-0.5">Storage locations, batch/serial tracking, and General Ledger posting accounts</p>
                </div>
              </div>

              {/* Warehouse & Storage Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Primary Warehouse <span className="text-[#4F8EF7]">*</span></label>
                  <select
                    name="warehouse"
                    value={form.warehouse}
                    onChange={handleInputChange}
                    className={inputClass}
                  >
                    {WAREHOUSES.map(w => (
                      <option key={w} value={w} className="bg-[#111625] text-white">{w}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Storage Bin / Location</label>
                  <input
                    type="text"
                    name="storage_bin"
                    value={form.storage_bin}
                    onChange={handleInputChange}
                    placeholder="e.g. Rack A-04, Bin 12"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Stock Thresholds */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className={labelClass}>Min Stock Level</label>
                  <input
                    type="number"
                    name="min_stock_level"
                    value={form.min_stock_level}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Max Stock Level</label>
                  <input
                    type="number"
                    name="max_stock_level"
                    value={form.max_stock_level}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Reorder Level</label>
                  <input
                    type="number"
                    name="reorder_level"
                    value={form.reorder_level}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Reorder Quantity</label>
                  <input
                    type="number"
                    name="reorder_qty"
                    value={form.reorder_qty}
                    onChange={handleInputChange}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Traceability Toggles */}
              <div className="border-t border-white/[0.08] pt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 block mb-3">
                  Traceability Controls
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                    <div>
                      <span className="text-xs font-semibold text-white block">Batch Tracking *</span>
                      <span className="text-[10px] text-white/40">Track manufacturing lot</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle("batch_tracking")}
                      className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                        form.batch_tracking ? "bg-[#4F8EF7]" : "bg-white/[0.15]"
                      }`}
                    >
                      <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${form.batch_tracking ? "translate-x-4" : "translate-x-0"}`} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                    <div>
                      <span className="text-xs font-semibold text-white block">Serial Tracking *</span>
                      <span className="text-[10px] text-white/40">Unique device serials</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle("serial_tracking")}
                      className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                        form.serial_tracking ? "bg-[#4F8EF7]" : "bg-white/[0.15]"
                      }`}
                    >
                      <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${form.serial_tracking ? "translate-x-4" : "translate-x-0"}`} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                    <div>
                      <span className="text-xs font-semibold text-white block">Expiry Tracking</span>
                      <span className="text-[10px] text-white/40">Shelf-life expiration</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle("expiry_tracking")}
                      className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                        form.expiry_tracking ? "bg-[#4F8EF7]" : "bg-white/[0.15]"
                      }`}
                    >
                      <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${form.expiry_tracking ? "translate-x-4" : "translate-x-0"}`} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Financial Ledger Mapping */}
              <div className="border-t border-white/[0.08] pt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 block mb-3">
                  General Ledger Posting Accounts
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Inventory Account (Asset) <span className="text-[#4F8EF7]">*</span></label>
                    <input
                      type="text"
                      name="inventory_account"
                      value={form.inventory_account}
                      onChange={handleInputChange}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Sales Revenue Account <span className="text-[#4F8EF7]">*</span></label>
                    <input
                      type="text"
                      name="sales_account"
                      value={form.sales_account}
                      onChange={handleInputChange}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Purchase Expense Account <span className="text-[#4F8EF7]">*</span></label>
                    <input
                      type="text"
                      name="purchase_account"
                      value={form.purchase_account}
                      onChange={handleInputChange}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>COGS Account (Cost of Goods Sold) <span className="text-[#4F8EF7]">*</span></label>
                    <input
                      type="text"
                      name="cogs_account"
                      value={form.cogs_account}
                      onChange={handleInputChange}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {/* Scope & Attachments */}
              <div className="border-t border-white/[0.08] pt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 block">
                    Specification Documents & Scope
                  </span>
                  <button
                    type="button"
                    onClick={() => docInputRef.current?.click()}
                    disabled={uploadingDoc}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#4F8EF7]/10 hover:bg-[#4F8EF7]/20 border border-[#4F8EF7]/30 text-[#4F8EF7] text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Upload size={13} />
                    <span>{uploadingDoc ? "Attaching..." : "Attach Document"}</span>
                  </button>
                  <input
                    type="file"
                    ref={docInputRef}
                    onChange={handleDocUpload}
                    className="hidden"
                  />
                </div>

                {form.attachments.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {form.attachments.map((file, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText size={15} className="text-[#4F8EF7] shrink-0" />
                          <span className="text-xs text-white truncate">{file.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1 text-white/50 hover:text-white"
                          >
                            <ExternalLink size={13} />
                          </a>
                          <button
                            type="button"
                            onClick={() => removeAttachment(idx)}
                            className="p-1 text-red-400/60 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className={labelClass}>Scope of Work (Services / Installation)</label>
                    <textarea
                      name="scope_of_work"
                      value={form.scope_of_work}
                      onChange={handleInputChange}
                      rows={2}
                      placeholder="Service deliverables or scope milestones..."
                      className={`${inputClass} resize-none`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Internal Remarks / Vendor Notes</label>
                    <textarea
                      name="remarks"
                      value={form.remarks}
                      onChange={handleInputChange}
                      rows={2}
                      placeholder="Confidential notes or supplier remarks..."
                      className={`${inputClass} resize-none`}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
