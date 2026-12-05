"use client";

import { useEffect } from "react";
import { RefreshCw, Landmark } from "lucide-react";

export default function AccountingErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Accounting Segment Error]", error);
  }, [error]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 bg-card text-card-foreground rounded-2xl border border-red-500/20 m-6 min-h-[380px]">
      <div className="bg-red-500/10 p-4 rounded-2xl mb-4 border border-red-500/20">
        <Landmark className="h-10 w-10 text-red-400" />
      </div>
      <h3 className="text-xl font-bold mb-1">Financial Ledger View Unavailable</h3>
      <p className="text-muted-foreground mb-6 text-sm max-w-md text-center">
        An error occurred while compiling the account ledgers or trial balance. Your general ledger books remain strictly balanced.
      </p>

      <div className="bg-muted/40 p-3 rounded-xl border border-border w-full max-w-lg mb-6 overflow-auto">
        <p className="text-red-400 font-mono text-xs break-all">{error.message || "Failed to render accounting books."}</p>
      </div>

      <button
        onClick={() => reset()}
        className="px-5 py-2.5 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl font-medium text-sm transition-all flex items-center gap-2 shadow-sm"
      >
        <RefreshCw className="h-4 w-4" /> Recalculate Ledger
      </button>
    </div>
  );
}
