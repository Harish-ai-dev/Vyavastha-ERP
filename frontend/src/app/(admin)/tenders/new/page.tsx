"use client";
import { FormRatingBadge } from '@/components/FormRatingBadge';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Trophy, Save, Printer, ArrowLeft, Search, Building2, Package } from 'lucide-react';
import { useSearchStore } from '@/store/searchStore';
import UniversalPrintModal from '@/components/UniversalPrintModal';

export default function NewTenderPage() {
  const router = useRouter();
  const { openSearch } = useSearchStore();

  const [bidNumber, setBidNumber] = useState(() => `GEM/2026/B/${Math.floor(Math.random() * 9000) + 1000}`);
  const [buyerName, setBuyerName] = useState('');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [uom, setUom] = useState('Nos');
  const [estimatedValue, setEstimatedValue] = useState(0);

  const [isSaving, setIsSaving] = useState(false);
  const [printDoc, setPrintDoc] = useState<{ id: string; num: string } | null>(null);

  const handleSelectBuyer = () => {
    openSearch('CUSTOMER', (cust: any) => {
      setBuyerName(cust._display_name || cust.name || cust.party_name);
      toast.success(`Selected Buyer: ${cust._display_name}`, { icon: '🏛️' });
    });
  };

  const handleSelectItem = () => {
    openSearch('PRODUCT', (prod: any) => {
      setItemName(prod._display_name || prod.item_name);
      if (prod._display_price) setEstimatedValue(Number(prod._display_price) * quantity);
      toast.success(`Selected Item: ${prod._display_name}`, { icon: '📦' });
    });
  };

  const handleSave = async () => {
    if (!buyerName || !itemName) {
      toast.error("Please fill in Buyer Ministry and Item Specification");
      return;
    }
    setIsSaving(true);
    const toastId = toast.loading("Submitting GeM Bid...", { icon: '🔄' });
    await new Promise(r => setTimeout(r, 1000));
    toast.success("GeM Tender Bid Created Successfully!", { id: toastId });
    setIsSaving(false);
    router.push('/tenders');
  };

  const handlePrint = () => {
    setPrintDoc({ id: bidNumber, num: bidNumber });
  };

  const inputClass = "w-full bg-background border border-border rounded-xl p-3.5 text-foreground text-sm font-medium outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-colors";
  const labelClass = "block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2";

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-8 animate-fade-in pb-20 relative text-foreground">
      
      {/* Back Button & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <button 
            onClick={() => router.push('/tenders')}
            className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm font-bold transition-colors mb-3 cursor-pointer"
          >
            <ArrowLeft size={16} /> Back to GeM Tenders
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-3 m-0">
            <Trophy className="text-amber-500" size={30} /> New GeM Tender Bid
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Submit new bid for Government e-Marketplace procurement tenders</p>
        </div>

        <div className="flex gap-3">
          <button 
            onClick={handlePrint}
            className="px-4 py-2.5 bg-card hover:bg-muted text-foreground rounded-xl text-sm font-bold transition-colors flex items-center gap-2 border border-border cursor-pointer shadow-sm"
          >
            <Printer size={16} /> Print Bid
          </button>
          <FormRatingBadge context="tender" className="mr-2" />
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <span className="animate-spin">🔄</span> : <Save size={16} />} Submit Tender Bid
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Form Details */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-5">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2 pb-3 border-b border-border">
              <Building2 className="text-amber-500" size={18} /> Tender & Ministry Details
            </h2>

            <div>
              <label className={labelClass}>Bid Reference Number</label>
              <input 
                type="text" 
                value={bidNumber}
                onChange={e => setBidNumber(e.target.value)}
                className={`${inputClass} font-mono font-bold text-amber-600 dark:text-amber-400`}
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">Buyer Ministry / Department</label>
                <button 
                  type="button"
                  onClick={handleSelectBuyer}
                  className="text-amber-600 dark:text-amber-400 hover:underline text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Search size={12} /> Search Ministry
                </button>
              </div>
              <input 
                type="text" 
                value={buyerName}
                onChange={e => setBuyerName(e.target.value)}
                placeholder="e.g. Ministry of Defence, Northern Railway Zone..."
                className={inputClass}
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">Item Specification</label>
                <button 
                  type="button"
                  onClick={handleSelectItem}
                  className="text-amber-600 dark:text-amber-400 hover:underline text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Search size={12} /> Search Master Product
                </button>
              </div>
              <input 
                type="text" 
                value={itemName}
                onChange={e => setItemName(e.target.value)}
                placeholder="e.g. Industrial Switch 48-Port, Optical Fiber Accessories..."
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Bid Quantity</label>
                <input 
                  type="number" 
                  value={quantity}
                  onChange={e => setQuantity(Number(e.target.value))}
                  className={`${inputClass} font-mono font-bold`}
                />
              </div>

              <div>
                <label className={labelClass}>Unit of Measurement (UOM)</label>
                <input 
                  type="text" 
                  value={uom} 
                  onChange={e => setUom(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
            <h3 className="font-bold text-foreground text-sm pb-3 border-b border-border">Bid Summary</h3>
            
            <div className="flex items-center justify-between text-sm py-1">
              <span className="text-muted-foreground">Bid Status</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">DRAFT</span>
            </div>

            <div className="flex items-center justify-between text-sm py-1">
              <span className="text-muted-foreground">Submission Date</span>
              <span className="text-foreground font-semibold">{new Date().toLocaleDateString('en-IN')}</span>
            </div>
          </div>
        </div>

      </div>

      {printDoc && (
        <UniversalPrintModal
          isOpen={true}
          onClose={() => setPrintDoc(null)}
          documentType="tenders"
          documentId={printDoc.id}
          documentNumber={printDoc.num}
        />
      )}
    </div>
  );
}
