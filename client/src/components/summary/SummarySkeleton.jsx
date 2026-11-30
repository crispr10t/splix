export function SummarySkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading summary insights">
      {/* Row 1: 4 Stat Tiles (2x2 mobile, 4-across desktop) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-ink-200/80 bg-white/95 p-3.5 sm:p-4 shadow-xs space-y-2.5"
          >
            <div className="h-3 w-20 rounded bg-ink-100" />
            <div className="h-6 w-24 rounded bg-ink-200/80" />
            <div className="h-3 w-28 rounded bg-ink-100" />
          </div>
        ))}
      </div>

      {/* Row 2: 2-column chart cards on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-ink-200/80 bg-white/95 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="h-3.5 w-28 rounded bg-ink-100" />
          <div className="flex flex-col md:flex-row items-center gap-5 py-2">
            <div className="h-44 w-44 rounded-full border-[18px] border-ink-100 shrink-0" />
            <div className="w-full space-y-2.5">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="h-7 w-full rounded-lg bg-ink-100/80" />
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-ink-200/80 bg-white/95 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-32 rounded bg-ink-100" />
            <div className="h-3.5 w-24 rounded bg-ink-100" />
          </div>
          <div className="h-10 w-full rounded-xl bg-ink-50 border border-ink-100" />
          <div className="space-y-3 py-1">
            {[0, 1, 2].map((row) => (
              <div key={row} className="space-y-1.5">
                <div className="h-3 w-4/5 rounded-full bg-ink-100" />
                <div className="h-3 w-3/5 rounded-full bg-ink-100/70" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Settlement Progress Gauge card */}
      <div className="rounded-2xl border border-ink-200/80 bg-white/95 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="h-3.5 w-36 rounded bg-ink-100" />
        <div className="flex flex-col items-center py-4 gap-2">
          <div className="h-24 w-48 rounded-t-full border-[14px] border-b-0 border-ink-100" />
          <div className="h-3 w-44 rounded bg-ink-100" />
        </div>
      </div>
    </div>
  );
}
