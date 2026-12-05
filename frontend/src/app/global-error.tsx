"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global Error Caught:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-[#0B1121] text-white flex items-center justify-center h-screen">
        <div className="text-center p-8 max-w-lg">
            <h1 className="text-4xl font-black mb-4 text-red-500">FATAL ERROR</h1>
            <p className="text-slate-400 mb-8">A critical error occurred that crashed the root layout. Please refresh the page.</p>
            <div className="bg-black/50 p-4 rounded text-left overflow-auto text-xs font-mono text-red-400 mb-8">
                {error.message}
            </div>
            <button
                onClick={() => reset()}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-all"
            >
                Try Again
            </button>
        </div>
      </body>
    </html>
  );
}
