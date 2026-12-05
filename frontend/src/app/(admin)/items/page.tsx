"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ColumnDef } from "@tanstack/react-table";
import {
  Plus,
  Search,
  Package,
  Boxes,
  Wrench,
  IndianRupee,
  RefreshCw,
  Edit,
  Trash2,
  SlidersHorizontal,
  AlertTriangle,
  ArrowUpDown,
  History,
  CheckCircle2,
  ScanLine
} from "lucide-react";
import toast from "react-hot-toast";

import { api } from "@/api/client";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { SmartDataTable } from "@/components/SmartDataTable";
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormRatingBadge } from '@/components/FormRatingBadge';

const fmtAmt = (v: number) => 
  `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ItemsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [typeFilter, setTypeFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [deleteItem, setDeleteItem] = useState<any | null>(null);
  
  // Stock adjustment modal state
  const [adjustItem, setAdjustItem] = useState<any | null>(null);
  const [newStockQty, setNewStockQty] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState<string>("Physical Stock Verification Count");
  const [isAdjusting, setIsAdjusting] = useState<boolean>(false);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);

  // Optical Keyboard-Wedge Barcode Scanner Gun Listener
  useBarcodeScanner({
    autoResolveBackend: true,
    onScan: (scannedCode, itemData) => {
      if (itemData) {
        setHighlightedItemId(itemData.id || itemData.item_id);
        toast.success(`Scanned: ${itemData.item_id || itemData.sku} - ${itemData.name || itemData.item_name}`);
      } else {
        const match = products.find(
          (p: any) =>
            p.barcode === scannedCode ||
            p.sku === scannedCode ||
            p.item_id === scannedCode ||
            p.search_code === scannedCode
        );
        if (match) {
          setHighlightedItemId(match.id || match.item_id);
          toast.success(`Found Item: ${match.item_id || match.sku} - ${match.name || match.item_name}`);
        } else {
          toast.error(`Barcode not registered: ${scannedCode}`);
        }
      }
    },
  });

  const { data: rawProducts = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["products"],
    queryFn: () => api.getProducts().then(data => Array.isArray(data) ? data : ((data as any)?.items || (data as any)?.results || [])),
    refetchOnMount: "always",
  });

  useEffect(() => {
    const handleCatalogChanged = () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
    };
    window.addEventListener("vyavastha-catalog-changed", handleCatalogChanged);
    return () => window.removeEventListener("vyavastha-catalog-changed", handleCatalogChanged);
  }, [queryClient]);

  const products: any[] = Array.isArray(rawProducts) ? rawProducts : [];

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => api.deleteProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      window.dispatchEvent(new CustomEvent("vyavastha-catalog-changed", { detail: { entity: "item", action: "delete" } }));
      toast.success("Item removed from catalog successfully");
      setDeleteItem(null);
    },
    onError: (err: any) => {
      // Keep dialog open so user can retry or cancel
      toast.error(err?.message || err?.response?.data?.detail || "Failed to delete item");
    },
  });

  const executeDelete = () => {
    if (deleteItem) {
      deleteMutation.mutate(deleteItem.id);
    }
  };

  const handleStockAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;
    setIsAdjusting(true);
    const toastId = toast.loading("Recording perpetual stock ledger adjustment…");
    try {
      await api.adjustStock(String(adjustItem.id), Number(newStockQty));
      toast.success(`Stock for ${adjustItem.name || adjustItem.item_name} updated to ${newStockQty}`, { id: toastId });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      window.dispatchEvent(new CustomEvent("vyavastha-catalog-changed", { detail: { entity: "item", action: "adjust" } }));
      setAdjustItem(null);
    } catch (err: any) {
      toast.error(err.message || "Failed to adjust stock", { id: toastId });
    } finally {
      setIsAdjusting(false);
    }
  };

  // Distinct categories
  const categories = useMemo(() => {
    const cats = new Set<string>();
    products.forEach((p: any) => {
      if (p.category) cats.add(p.category);
    });
    return Array.from(cats);
  }, [products]);

  const normalizeUiType = (raw: any) => {
    const u = String(raw || "Product").trim().toUpperCase();
    if (u === "GOODS" || u === "PRODUCT") return "Product";
    if (u === "SERVICES" || u === "SERVICE") return "Service";
    return String(raw || "Product");
  };

  // Filtered products
  const filteredProducts = useMemo(() => {
    return products.filter((p: any) => {
      const uiType = normalizeUiType(p.item_type);
      const matchesType = typeFilter === "All" || uiType === typeFilter;
      const matchesCategory = categoryFilter === "All" || (p.category || "General") === categoryFilter;
      return matchesType && matchesCategory;
    });
  }, [products, typeFilter, categoryFilter]);

  // KPIs
  const totalItems = products.length;
  const productsCount = products.filter((p: any) => normalizeUiType(p.item_type) === "Product").length;
  const servicesCount = products.filter((p: any) => normalizeUiType(p.item_type) === "Service").length;
  const lowStockCount = products.filter((p: any) => {
    const min = Number(p.min_stock_level ?? 0);
    const stock = Number(p.stock_warehouse ?? p.opening_qty ?? 0);
    return min > 0 && stock <= min;
  }).length;
  const totalStockVal = products.reduce((acc: number, p: any) => {
    const qty = Number(p.stock_warehouse ?? p.opening_qty ?? 0);
    const rate = Number(p.purchase_price ?? p.standard_cost ?? 0);
    const val = Number(p.opening_stock_value ?? 0);
    return acc + (val > 0 ? val : qty * rate);
  }, 0);

  // Columns definition
  const columns: ColumnDef<any>[] = useMemo(() => [
    {
      accessorKey: "item_id",
      header: "Item ID / SKU",
      cell: ({ row }) => {
        const item = row.original;
        const itemId = item.item_id || item.sku || item.search_code || "—";
        const isHighlighted = highlightedItemId && (item.id === highlightedItemId || item.item_id === highlightedItemId);
        return (
          <div className="flex flex-col gap-1 items-start">
            <span className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md border transition-all ${
              isHighlighted 
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400 ring-2 ring-emerald-500/50' 
                : 'bg-primary/10 border-primary/20 text-primary'
            }`}>
              {itemId}
            </span>
            {item.barcode && (
              <span className="font-mono text-[10px] text-muted-foreground flex items-center gap-1">
                <ScanLine className="h-2.5 w-2.5" /> {item.barcode}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "name",
      header: "Item Details",
      cell: ({ row }) => {
        const item = row.original;
        const name = item.name || item.item_name || "Catalog Item";
        return (
          <div className="flex flex-col max-w-[260px]">
            <span className="font-semibold text-foreground text-xs hover:text-primary transition-colors truncate" title={name}>
              {name}
            </span>
            <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-muted-foreground">
              <span>{item.category || "General"}</span>
              {item.brand && (
                <>
                  <span>•</span>
                  <span>{item.brand}</span>
                </>
              )}
              {(item.hsn_sac || item.hsn_sac_code) && (
                <>
                  <span>•</span>
                  <span className="font-mono">HSN: {item.hsn_sac || item.hsn_sac_code}</span>
                </>
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "item_type",
      header: "Type",
      cell: ({ row }) => {
        const type = normalizeUiType(row.original.item_type);
        const variant = 
          type === "Product" ? "default" :
          type === "Service" ? "secondary" :
          type === "Asset" ? "warning" : "info";
        return (
          <Badge variant={variant} size="sm">
            {type}
          </Badge>
        );
      },
    },
    {
      accessorKey: "unit",
      header: "UOM",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground font-mono">
          {String(row.original.unit || row.original.uom || "Nos")}
        </span>
      ),
    },
    {
      accessorKey: "sales_price",
      header: () => <div className="text-right">Sales Rate</div>,
      cell: ({ row }) => {
        const item = row.original;
        const price = Number(item.selling_price ?? item.sales_price ?? item.default_unit_price ?? 0);
        return (
          <div className="text-right">
            <span className="font-mono font-semibold text-foreground text-xs">
              {fmtAmt(price)}
            </span>
            {item.purchase_price > 0 && (
              <div className="text-[10px] font-mono text-muted-foreground">
                Cost: {fmtAmt(item.purchase_price)}
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "stock_warehouse",
      header: () => <div className="text-right">Stock on Hand</div>,
      cell: ({ row }) => {
        const item = row.original;
        const stock = Number(item.current_stock ?? item.stock_warehouse ?? item.opening_qty ?? 0);
        const isLow = item.min_stock_level > 0 && stock <= item.min_stock_level;
        return (
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5">
              <span className={`font-mono text-xs font-semibold ${isLow ? "text-amber-400" : "text-foreground"}`}>
                {stock} {item.unit || item.uom || "Nos"}
              </span>
              {isLow && (
                <Badge variant="warning" size="sm" className="text-[9px] px-1 py-0">
                  LOW
                </Badge>
              )}
            </div>
            <span className="text-[10px] text-muted-foreground block truncate">
              {item.warehouse || "Main Godown"}
            </span>
          </div>
        );
      },
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      enableSorting: false,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <div 
            className="flex items-center justify-end gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Quick Stock Adjustment */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={() => {
                setAdjustItem(item);
                setNewStockQty(Number(item.stock_warehouse ?? item.opening_qty ?? 0));
              }}
              title="Quick Adjust Stock Quantity"
              className="size-7 text-muted-foreground hover:text-primary"
            >
              <History className="size-3.5" />
            </Button>

            {/* Edit Master */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={() => router.push(`/items/${item.id}`)}
              title="Edit Item Master"
              className="size-7 text-muted-foreground hover:text-foreground"
            >
              <Edit className="size-3.5" />
            </Button>

            {/* Delete Item */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={() => setDeleteItem(item)}
              title="Delete Item"
              className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 border-destructive/20"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        );
      },
    },
  ], [router]);

  return (
    <div className="w-full space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Inventory &amp; Item Master
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Perpetual inventory tracking, SKU catalog, HSN/SAC statutory codes, and stock valuation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <FormRatingBadge context="item" />
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="h-9 px-2.5 text-xs"
            title="Refresh Catalog"
          >
            <RefreshCw className="size-3.5" />
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={() => router.push('/items/new')}
            className="h-9 px-3 text-xs font-semibold"
          >
            <Plus className="size-4 mr-1.5" />
            New Item
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Catalog</span>
            <div className="size-7 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center">
              <Boxes className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-foreground">
            {totalItems}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {productsCount} goods, {servicesCount} services
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Physical Products</span>
            <div className="size-7 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center">
              <Package className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-sky-400">
            {productsCount}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            Held in warehouse stock
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Turnkey &amp; Labor</span>
            <div className="size-7 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
              <Wrench className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-purple-400">
            {servicesCount}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            Billable service codes
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Stock Valuation</span>
            <div className="size-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <IndianRupee className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-emerald-400">
            ₹{Math.round(totalStockVal).toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {lowStockCount > 0 ? (
              <span className="text-amber-400 font-medium">{lowStockCount} items at reorder level</span>
            ) : (
              <span>Optimal reserve balance</span>
            )}
          </div>
        </div>
      </div>

      {/* Type & Category Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {["All", "Product", "Service", "Asset", "Consumable"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setTypeFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                typeFilter === tab
                  ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              {tab === "All" ? "All Items" : `${tab}s`}
            </button>
          ))}
        </div>

        {categories.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-8 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Enterprise Data Grid */}
      <SmartDataTable
        columns={columns}
        data={filteredProducts}
        searchKey="name"
        searchPlaceholder="Filter items by name, SKU, brand..."
        isLoading={isLoading}
        isError={isError}
        errorTitle="Unable to load catalog items"
        errorDescription="Could not retrieve the inventory catalog from the backend. Please check your network or try again."
        onRowClick={(row) => router.push(`/items/${row.id}`)}
        exportFileName="Inventory_Master_Catalog"
        emptyTitle="No catalog items found"
        emptyDescription={
          typeFilter !== "All" || categoryFilter !== "All"
            ? "Try resetting your type or category filter."
            : "Register your first product, service, or assembly in the catalog."
        }
        emptyAction={
          <Button
            size="sm"
            onClick={() => router.push('/items/new')}
            className="mt-2 text-xs"
          >
            <Plus className="size-3.5 mr-1.5" />
            Create First Item
          </Button>
        }
      />

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog
        open={Boolean(deleteItem)}
        onOpenChange={(open) => !open && setDeleteItem(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Catalog Item?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove <strong className="text-foreground">{deleteItem?.name || deleteItem?.item_name}</strong>? This item will be archived and will no longer be selectable on new quotations or invoices.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={executeDelete}
            >
              Confirm Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Stock Adjustment Modal */}
      <Dialog
        open={Boolean(adjustItem)}
        onOpenChange={(open) => !open && setAdjustItem(null)}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleStockAdjustment}>
            <DialogHeader>
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                  <History className="size-4" />
                </div>
                <div>
                  <DialogTitle className="text-base font-semibold">
                    Adjust Warehouse Stock
                  </DialogTitle>
                  <DialogDescription className="text-xs">
                    Perpetual inventory count reconciliation for {adjustItem?.name || adjustItem?.item_name}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-3.5 my-4 text-xs">
              <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">SKU / Code:</span>
                  <span className="font-mono font-medium text-foreground">{adjustItem?.sku || adjustItem?.search_code || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Current Recorded Stock:</span>
                  <span className="font-mono font-bold text-foreground">
                    {adjustItem?.stock_warehouse ?? adjustItem?.opening_qty ?? 0} {adjustItem?.unit || adjustItem?.uom || "Nos"}
                  </span>
                </div>
              </div>

              <div>
                <Label htmlFor="adj-qty" className="text-xs font-medium mb-1.5 block">
                  New Verified Stock Quantity *
                </Label>
                <Input
                  id="adj-qty"
                  type="number"
                  step="1"
                  value={newStockQty}
                  onChange={(e) => setNewStockQty(parseFloat(e.target.value) || 0)}
                  required
                  className="font-mono font-semibold"
                />
              </div>

              <div>
                <Label htmlFor="adj-reason" className="text-xs font-medium mb-1.5 block">
                  Adjustment Audit Reason
                </Label>
                <select
                  id="adj-reason"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="Physical Stock Verification Count">Physical Stock Verification Count</option>
                  <option value="Damaged / Spoiled Stock Write-Off">Damaged / Spoiled Stock Write-Off</option>
                  <option value="Opening Balance Correction">Opening Balance Correction</option>
                  <option value="Internal Factory Consumption">Internal Factory Consumption</option>
                </select>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAdjustItem(null)}
                disabled={isAdjusting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isAdjusting}
                className="bg-primary text-primary-foreground"
              >
                {isAdjusting ? "Recording…" : "Save Adjustment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
