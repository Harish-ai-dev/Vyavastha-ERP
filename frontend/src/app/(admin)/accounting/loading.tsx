// Next.js 16 Segment Suspense Skeleton for General Ledger & Financial Accounting
export default function AccountingLoading() {
  return (
    <div className="flex flex-col gap-6 p-6 w-full animate-pulse">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <div className="h-8 w-60 rounded-xl bg-white/5" />
          <div className="h-4 w-80 rounded-lg bg-white/[0.03]" />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-10 w-40 rounded-xl bg-white/10" />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/[0.04] border border-white/[0.05] p-4 flex flex-col justify-between">
            <div className="h-4 w-28 rounded bg-white/5" />
            <div className="h-7 w-28 rounded bg-white/10" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-white/[0.05] bg-white/[0.02] overflow-hidden mt-2">
        <div className="h-12 bg-white/[0.04] border-b border-white/[0.05]" />
        {[...Array(7)].map((_, i) => (
          <div key={i} className="h-14 border-b border-white/[0.03] flex items-center px-4 gap-4">
            <div className="h-4 w-28 rounded bg-white/5 font-mono" />
            <div className="h-4 w-48 rounded bg-white/[0.06]" />
            <div className="h-4 w-24 rounded bg-white/5 ml-auto text-right font-mono" />
            <div className="h-4 w-24 rounded bg-white/5 text-right font-mono" />
          </div>
        ))}
      </div>
    </div>
  );
}
