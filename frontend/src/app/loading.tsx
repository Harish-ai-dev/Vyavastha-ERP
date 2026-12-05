// Lightweight skeleton for page transitions — much faster than a full-screen spinner.
// nextjs-toploader (in root layout) handles the top progress bar.
export default function Loading() {
  return (
    <div className="flex flex-col gap-6 p-6 w-full animate-pulse">
      {/* Page title skeleton */}
      <div className="h-8 w-56 rounded-xl bg-white/5" />
      <div className="h-4 w-36 rounded-lg bg-white/[0.03]" />

      {/* KPI cards skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/[0.04] border border-white/[0.05]" />
        ))}
      </div>

      {/* Table skeleton */}
      <div className="rounded-2xl border border-white/[0.05] bg-white/[0.02] overflow-hidden mt-2">
        <div className="h-12 bg-white/[0.04] border-b border-white/[0.05]" />
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-12 border-b border-white/[0.03] flex items-center px-4 gap-4">
            <div className="h-3 w-24 rounded bg-white/[0.05]" />
            <div className="h-3 w-32 rounded bg-white/[0.04]" />
            <div className="h-3 w-20 rounded bg-white/[0.03] ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
