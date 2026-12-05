"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCcw } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isChunkError =
    /failed to load chunk|loading chunk|chunkloaderror/i.test(error.message || "");

  useEffect(() => {
    console.error("App Error Boundary Caught:", error);
  }, [error]);

  const handleRecover = () => {
    if (isChunkError && typeof window !== "undefined") {
      window.location.reload();
      return;
    }
    reset();
  };

  return (
    <div className="min-h-[60vh] flex-1 flex flex-col items-center justify-center p-8 bg-card text-foreground rounded-2xl border border-destructive/25">
      <div className="bg-destructive/10 p-5 rounded-full mb-5">
        <AlertTriangle size={40} className="text-destructive" />
      </div>
      <h2 className="text-xl font-bold mb-2 text-foreground">
        {isChunkError ? "Application updated" : "Something went wrong!"}
      </h2>
      <p className="text-sm text-muted-foreground mb-6 max-w-md text-center">
        {isChunkError
          ? "A newer frontend build is ready. Reload this page to fetch the latest bundle."
          : "We encountered an unexpected error in this view. Other sections continue running normally."}
      </p>

      <div className="bg-secondary/60 p-3.5 rounded-xl border border-border w-full max-w-md mb-6 overflow-auto">
        <p className="text-destructive font-mono text-xs break-words">{error.message || "Unknown Error"}</p>
      </div>

      <button
        type="button"
        onClick={handleRecover}
        className="min-h-11 px-6 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-semibold text-sm transition-colors inline-flex items-center gap-2 cursor-pointer"
      >
        <RefreshCcw size={16} /> {isChunkError ? "Reload Page" : "Try Again"}
      </button>
    </div>
  );
}
