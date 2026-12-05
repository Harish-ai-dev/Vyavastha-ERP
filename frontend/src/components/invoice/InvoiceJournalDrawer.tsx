"use client";

import React, { useEffect, useState } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen, CheckCircle2, ShieldCheck, Printer, Loader2, AlertCircle } from "lucide-react";
import { api } from "@/api/client";

interface InvoiceJournalDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: any | null;
}

interface JournalLineView {
  code: string;
  account: string;
  debit: number;
  credit: number;
  narration: string;
}

export function InvoiceJournalDrawer({
  open,
  onOpenChange,
  invoice,
}: InvoiceJournalDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [entryNumber, setEntryNumber] = useState<string | null>(null);
  const [journalLines, setJournalLines] = useState<JournalLineView[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !invoice?.id) return;
    let active = true;
    setLoading(true);
    setFetchError(null);
    setJournalLines([]);
    setEntryNumber(null);

    api
      .getInvoiceJournal(String(invoice.id), invoice.journal_entry_id ? String(invoice.journal_entry_id) : undefined)
      .then((res: any) => {
        if (!active) return;
        const entry = Array.isArray(res) ? res[0] : res;
        if (!entry) {
          setJournalLines([]);
          return;
        }
        setEntryNumber(entry.entry_number || entry.voucher_no || String(entry.id));
        const rawLines = Array.isArray(entry.items) ? entry.items : (Array.isArray(entry.lines) ? entry.lines : []);
        setJournalLines(
          rawLines.map((l: any) => ({
            code: String(l.account_code || l.code || "GL"),
            account: String(l.account_name || l.account || "Ledger Account"),
            debit: Number(l.debit || 0),
            credit: Number(l.credit || 0),
            narration: String(l.narration || entry.narration || ""),
          }))
        );
      })
      .catch((err: any) => {
        if (!active) return;
        setFetchError(err?.message || "Failed to load ledger voucher");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, invoice?.id, invoice?.journal_entry_id]);

  if (!invoice) return null;

  const invoiceNo = invoice.invoice_number || invoice.voucher_no || `INV-${invoice.id}`;
  const totalDebits = journalLines.reduce((acc, l) => acc + l.debit, 0);
  const totalCredits = journalLines.reduce((acc, l) => acc + l.credit, 0);
  const isBalanced = journalLines.length > 0 && Math.abs(totalDebits - totalCredits) < 0.01;

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="right" className="sm:max-w-xl">
        <DrawerHeader>
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
              <BookOpen className="size-4" />
            </div>
            <div>
              <DrawerTitle className="text-base font-semibold">
                Double-Entry General Ledger Voucher
              </DrawerTitle>
              <DrawerDescription className="text-xs">
                Server-authoritative posting audit trail for {invoiceNo}
              </DrawerDescription>
            </div>
          </div>
        </DrawerHeader>

        <div className="space-y-4 my-2 text-xs">
          {/* Header Metadata */}
          <div className="grid grid-cols-2 gap-3 p-3 rounded-lg border border-border bg-muted/30">
            <div>
              <span className="text-muted-foreground block text-[11px]">Voucher Reference</span>
              <span className="font-mono font-semibold text-foreground text-xs">
                {entryNumber || (invoice.journal_entry_id ? `JV-${String(invoice.journal_entry_id).slice(0, 8)}` : "Not Yet Posted")}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Posting Equilibrium</span>
              <Badge variant={isBalanced ? "success" : "destructive"} size="sm" className="mt-0.5">
                <CheckCircle2 className="size-3 mr-1" />
                {loading
                  ? "Verifying..."
                  : journalLines.length === 0
                  ? "Unposted Draft"
                  : isBalanced
                  ? "Balanced (0.00 Diff)"
                  : "Unbalanced"}
              </Badge>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Source Document</span>
              <span className="font-medium text-foreground">{invoiceNo}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Document Status</span>
              <span className="font-medium text-foreground">{invoice.status || "POSTED"}</span>
            </div>
          </div>

          {/* Posting Table / States */}
          {loading ? (
            <div className="rounded-lg border border-border p-8 flex items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              <span>Loading general ledger journal voucher...</span>
            </div>
          ) : fetchError ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 flex items-start gap-2 text-destructive">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{fetchError}</span>
            </div>
          ) : journalLines.length === 0 ? (
            <div className="rounded-lg border border-border bg-muted/20 p-6 text-center text-muted-foreground">
              No General Ledger journal entry has been posted for {invoiceNo} yet. Post the invoice to record double-entry debits and credits.
            </div>
          ) : (
            <div className="rounded-lg border border-border overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">Account &amp; Narration</th>
                    <th className="px-3 py-2.5 text-right w-24">Debit (₹)</th>
                    <th className="px-3 py-2.5 text-right w-24">Credit (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {journalLines.map((line, idx) => (
                    <tr key={idx} className="hover:bg-muted/20">
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-foreground flex items-center gap-1.5">
                          <span className="font-mono text-[10px] text-muted-foreground">[{line.code}]</span>
                          <span>{line.account}</span>
                        </div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          {line.narration}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-foreground font-medium">
                        {line.debit > 0 ? line.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-foreground font-medium">
                        {line.credit > 0 ? line.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-muted/40 font-semibold border-t border-border">
                  <tr>
                    <td className="px-3 py-2 text-foreground">Total Posting Value</td>
                    <td className="px-3 py-2 text-right font-mono text-emerald-400">
                      ₹{totalDebits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-emerald-400">
                      ₹{totalCredits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* Audit Trail Note */}
          <div className="rounded-lg border border-border/80 bg-background/50 p-3 space-y-1 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-1.5 text-foreground font-medium">
              <ShieldCheck className="size-3.5 text-emerald-400" />
              <span>Immutable MCA 2014 &amp; GST Rule 46 Compliance</span>
            </div>
            <p>
              This transaction is cryptographically registered in the double-entry general ledger. Any subsequent cancellation generates an offsetting credit note or reversal journal entry.
            </p>
          </div>
        </div>

        <DrawerFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="mr-auto"
          >
            <Printer className="size-3.5 mr-1.5" />
            Print Ledger
          </Button>
          <Button 
            variant="secondary" 
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
