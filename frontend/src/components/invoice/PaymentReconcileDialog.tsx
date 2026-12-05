"use client";

import React, { useState, useEffect } from "react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription, 
  DialogFooter 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CreditCard, CheckCircle2, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/api/client";

interface PaymentReconcileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: any | null;
  onSuccess: () => void;
}

export function PaymentReconcileDialog({
  open,
  onOpenChange,
  invoice,
  onSuccess,
}: PaymentReconcileDialogProps) {
  const [amount, setAmount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<string>("BANK_TRANSFER");
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [referenceNo, setReferenceNo] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totalAmount = Number(invoice?.gross_total || invoice?.grand_total || invoice?.total_amount || 0);
  const residualAmount = invoice?.amount_residual !== undefined && invoice?.amount_residual !== null 
    ? Number(invoice.amount_residual) 
    : totalAmount;

  useEffect(() => {
    if (invoice && open) {
      setAmount(residualAmount > 0 ? residualAmount : totalAmount);
      setPaymentDate(new Date().toISOString().split("T")[0]);
      setPaymentMode("BANK_TRANSFER");
      setReferenceNo("");
      setNotes("");
      setErrorMsg(null);
    }
  }, [invoice, open, residualAmount, totalAmount]);

  if (!invoice) return null;

  const invoiceNo = invoice.invoice_number || invoice.voucher_no || `INV-${invoice.id}`;
  const customerName = invoice.customer_name || invoice.client_name || "Customer";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (amount <= 0) {
      setErrorMsg("Payment amount must be greater than zero.");
      return;
    }

    if (amount > residualAmount && residualAmount > 0) {
      setErrorMsg(`Payment amount cannot exceed residual balance of ₹${residualAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}.`);
      return;
    }

    setIsSubmitting(true);
    const toastId = toast.loading("Processing payment reconciliation…");

    try {
      await api.reconcilePayment({
        invoice_id: String(invoice.id),
        amount: Number(amount),
        payment_date: paymentDate,
        payment_mode: paymentMode,
        reference_no: referenceNo || undefined,
      });

      toast.success(
        `Payment of ₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} successfully reconciled!`,
        { id: toastId }
      );
      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      const msg = err.message || "Failed to reconcile payment.";
      setErrorMsg(msg);
      toast.error(msg, { id: toastId });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <CreditCard className="size-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-semibold">
                  Record &amp; Reconcile Payment
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Settle outstanding balance against commercial invoice.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Invoice Summary Card */}
          <div className="my-4 rounded-lg border border-border bg-muted/40 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Invoice Reference:</span>
              <span className="font-mono font-semibold text-foreground">{invoiceNo}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Customer / Party:</span>
              <span className="font-medium text-foreground truncate max-w-[200px]">{customerName}</span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-border">
              <span className="text-muted-foreground">Total Bill Value:</span>
              <span className="font-mono font-medium text-foreground">
                ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-emerald-400">Current Residual Balance:</span>
              <span className="font-mono font-bold text-emerald-400 text-sm">
                ₹{residualAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Form Fields */}
          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor="rec-amount" className="text-xs font-medium">
                  Reconciliation Amount (₹) *
                </Label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAmount(residualAmount)}
                    className="text-[11px] text-primary hover:underline font-medium"
                  >
                    Full (₹{residualAmount.toFixed(0)})
                  </button>
                  <span className="text-muted-foreground text-[10px]">|</span>
                  <button
                    type="button"
                    onClick={() => setAmount(Number((residualAmount / 2).toFixed(2)))}
                    className="text-[11px] text-muted-foreground hover:text-foreground font-medium"
                  >
                    50%
                  </button>
                </div>
              </div>
              <Input
                id="rec-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={residualAmount > 0 ? residualAmount : undefined}
                value={amount}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                required
                className="font-mono font-semibold text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="rec-mode" className="text-xs font-medium mb-1.5 block">
                  Payment Method
                </Label>
                <select
                  id="rec-mode"
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="BANK_TRANSFER">Bank (NEFT/RTGS/IMPS)</option>
                  <option value="UPI">UPI / Digital QR</option>
                  <option value="CHEQUE">Cheque / DD</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>

              <div>
                <Label htmlFor="rec-date" className="text-xs font-medium mb-1.5 block">
                  Payment Date
                </Label>
                <Input
                  id="rec-date"
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="rec-ref" className="text-xs font-medium mb-1.5 block">
                Reference / UTR / Cheque #
              </Label>
              <Input
                id="rec-ref"
                type="text"
                placeholder="e.g. UTR-982348123"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                className="text-xs font-mono"
              />
            </div>
          </div>

          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || amount <= 0}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin mr-1.5" />
                  Reconciling…
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5 mr-1.5" />
                  Confirm Payment
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
