// Next.js 16 Segment Suspense Skeleton for Items & Inventory Catalog
export default function ItemsLoading() {
  return (
    <div className="flex flex-col gap-6 p-6 w-full animate-pulse">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <div className="h-8 w-48 rounded-xl bg-white/5" />
          <div className="h-4 w-64 rounded-lg bg-white/[0.03]" />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-10 w-28 rounded-xl bg-white/5" />
          <div className="h-10 w-32 rounded-xl bg-white/10" />
        </div>
      </div>

      {/* KPI Stats Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/[0.04] border border-white/[0.05] p-4 flex flex-col justify-between">
            <div className="h-4 w-24 rounded bg-white/5" />
            <div className="h-7 w-20 rounded bg-white/10" />
          </div>
        ))}
      </div>

      {/* Search & Filter Bar */}
      <div className="flex items-center gap-3 mt-2">
        <div className="h-10 flex-1 rounded-xl bg-white/[0.03] border border-white/[0.05]" />
        <div className="h-10 w-36 rounded-xl bg-white/[0.03] border border-white/[0.05]" />
      </div>

      {/* Table Skeleton */}
      <div className="rounded-2xl border border-white/[0.05] bg-white/[0.02] overflow-hidden mt-1">
        <div className="h-12 bg-white/[0.04] border-b border-white/[0.05]" />
        {[...Array(8)].map((_, i) => (
          <div key={i} className="h-14 border-b border-white/[0.03] flex items-center px-4 gap-4">
            <div className="h-5 w-24 rounded-md bg-white/5 font-mono" />
            <div className="flex flex-col gap-1.5 flex-1">
              <div className="h-4 w-44 rounded bg-white/[0.06]" />
              <div className="h-3 w-28 rounded bg-white/[0.03]" />
            </div>
            <div className="h-6 w-16 rounded-full bg-white/5" />
            <div className="h-4 w-20 rounded bg-white/5 text-right ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
