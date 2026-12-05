"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Database, 
  UploadCloud, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  FileCode, 
  ArrowRight,
  ShieldCheck 
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/api/client";

interface DesktopMigrationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function DesktopMigrationModal({
  open,
  onOpenChange,
  onSuccess,
}: DesktopMigrationModalProps) {
  const [jsonText, setJsonText] = useState("");
  const [fileName, setFileName] = useState("");
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationResult, setMigrationResult] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setErrorMsg(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        setJsonText(content);
      } catch (err) {
        setErrorMsg("Failed to read file.");
      }
    };
    reader.readAsText(file);
  };

  const handleExecuteMigration = async () => {
    if (!jsonText.trim()) {
      setErrorMsg("Please upload a backup file or paste migration JSON data.");
      return;
    }

    let parsedPayload: any;
    try {
      parsedPayload = JSON.parse(jsonText);
    } catch (e) {
      setErrorMsg("Invalid JSON format. Please verify the backup file syntax.");
      return;
    }

    setIsMigrating(true);
    setErrorMsg(null);
    const toastId = toast.loading("Ingesting legacy backup & mapping double-entry ledgers…");

    try {
      const res = await api.importDesktopMigration(parsedPayload);
      setMigrationResult(res);
      toast.success("Desktop migration completed successfully!", { id: toastId });
      onSuccess();
    } catch (err: any) {
      const msg = err.message || "Migration import failed.";
      setErrorMsg(msg);
      toast.error(msg, { id: toastId });
    } finally {
      setIsMigrating(false);
    }
  };

  const handleReset = () => {
    setJsonText("");
    setFileName("");
    setMigrationResult(null);
    setErrorMsg(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
              <Database className="size-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                Desktop Accounting Migration Hub
              </DialogTitle>
              <DialogDescription className="text-xs">
                Import legacy desktop software backups (Access, SQLite, JSON dumps) directly into your cloud ERP.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {migrationResult ? (
          <div className="space-y-4 my-3 text-xs">
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-emerald-400 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>Migration Ingestion Completed</span>
              </div>
              <p className="text-muted-foreground text-xs">
                All entities have been mapped to double-entry general ledgers, perpetual inventory, and customer parties.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-lg border border-border bg-card p-3 text-center">
                <div className="text-xs text-muted-foreground">Parties</div>
                <div className="text-lg font-bold font-mono text-foreground mt-0.5">
                  {migrationResult.parties_imported ?? migrationResult.parties?.length ?? "OK"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card p-3 text-center">
                <div className="text-xs text-muted-foreground">Accounts</div>
                <div className="text-lg font-bold font-mono text-foreground mt-0.5">
                  {migrationResult.accounts_imported ?? migrationResult.accounts?.length ?? "OK"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card p-3 text-center">
                <div className="text-xs text-muted-foreground">Items</div>
                <div className="text-lg font-bold font-mono text-foreground mt-0.5">
                  {migrationResult.items_imported ?? migrationResult.items?.length ?? "OK"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card p-3 text-center">
                <div className="text-xs text-muted-foreground">Vouchers</div>
                <div className="text-lg font-bold font-mono text-foreground mt-0.5">
                  {migrationResult.vouchers_imported ?? migrationResult.vouchers?.length ?? "OK"}
                </div>
              </div>
            </div>

            <DialogFooter className="mt-6">
              <Button onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
                Finish &amp; View Accounts
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4 my-2 text-xs">
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* File Dropzone */}
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center flex flex-col items-center justify-center gap-2 hover:border-primary/50 transition-colors">
              <UploadCloud className="size-8 text-muted-foreground" />
              <div>
                <p className="font-medium text-foreground text-xs">
                  {fileName ? fileName : "Upload desktop backup file"}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Supports JSON dumps, exported master tables, or MDB extracts
                </p>
              </div>
              <label className="mt-2 inline-flex items-center justify-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted cursor-pointer shadow-xs">
                Browse File
                <input
                  type="file"
                  accept=".json,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Direct JSON Editor Option */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Or paste raw backup JSON payload:
                </span>
                {jsonText && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-[10px] text-muted-foreground hover:text-foreground"
                  >
                    Clear text
                  </button>
                )}
              </div>
              <textarea
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                placeholder='{ "parties": [...], "accounts": [...], "items": [...] }'
                rows={5}
                className="w-full rounded-lg border border-input bg-card p-2.5 font-mono text-[11px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {/* Integrity Guarantee */}
            <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 p-2.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-4 text-primary shrink-0 mt-0.5" />
              <span>
                <strong>Idempotent Safe Ingestion:</strong> Existing vouchers and items are deduplicated by external code. Ledger postings automatically balance opening account balances.
              </span>
            </div>

            <DialogFooter className="mt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isMigrating}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleExecuteMigration}
                disabled={isMigrating || !jsonText.trim()}
                className="bg-primary text-primary-foreground"
              >
                {isMigrating ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin mr-1.5" />
                    Migrating…
                  </>
                ) : (
                  <>
                    <Database className="size-3.5 mr-1.5" />
                    Run Migration Import
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
