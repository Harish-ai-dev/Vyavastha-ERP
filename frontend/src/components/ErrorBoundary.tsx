"use client";

import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center p-10 m-5 text-center bg-destructive/5 border border-destructive/20 rounded-2xl">
          <AlertTriangle className="mb-4 text-destructive" size={48} />
          <h2 className="text-lg font-semibold text-destructive-foreground mb-2">
            Module Crashed
          </h2>
          <p className="text-sm text-destructive/80 mb-6 max-w-md">
            This specific section encountered an unexpected error. The rest of the application is still fully functional.
          </p>
          <div className="bg-black/20 rounded-lg px-3 py-3 mb-6 max-w-lg w-full overflow-x-auto text-xs text-amber-300 font-mono text-left">
            {this.state.error?.message || "Unknown Error"}
          </div>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              if (typeof window !== 'undefined') {
                window.location.reload();
              }
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-destructive text-destructive-foreground rounded-lg cursor-pointer font-medium text-sm hover:bg-destructive/90 transition-colors border-0"
          >
            <RefreshCw size={14} /> Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
