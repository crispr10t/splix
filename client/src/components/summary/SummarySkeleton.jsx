export function SummarySkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading summary insights">
      {/* Filter pill bar skeleton */}
      <div className="flex items-center gap-1.5">
        <div className="h-6 w-12 rounded-full bg-ink-200/80" />
        <div className="h-6 w-20 rounded-full bg-ink-100" />
        <div className="h-6 w-16 rounded-full bg-ink-100" />
        <div className="h-6 w-20 rounded-full bg-ink-100" />
        <div className="h-6 w-14 rounded-full bg-ink-100" />
        <div className="h-6 w-14 rounded-full bg-ink-100" />
      </div>

      {/* Overview Section Skeleton */}
      <div className="space-y-2">
        <div className="h-3.5 w-20 rounded bg-ink-200/80" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-ink-200/80 bg-white/95 p-4 sm:p-5 shadow-xs space-y-3"
            >
              <div className="space-y-2">
                <div className="h-3.5 w-24 rounded bg-ink-100" />
                <div className="h-7 w-28 rounded bg-ink-200/80" />
              </div>
              <div className="pt-2.5 border-t border-ink-100 flex gap-5">
                <div className="h-5 w-14 rounded bg-ink-100" />
                <div className="h-5 w-14 rounded bg-ink-100" />
                <div className="h-5 w-20 rounded bg-ink-100" />
              </div>
            </div>
          ))}

          <div className="rounded-2xl border border-ink-200/80 bg-white/95 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-start justify-between">
              <div className="space-y-1.5">
                <div className="h-3.5 w-32 rounded bg-ink-100" />
                <div className="h-3 w-24 rounded bg-ink-100/80" />
              </div>
              <div className="h-3.5 w-20 rounded bg-ink-100" />
            </div>
            <div className="h-36 flex items-center justify-center">
              <div className="h-24 w-44 rounded-t-full border-[14px] border-b-0 border-ink-100" />
            </div>
            <div className="h-3 w-36 mx-auto rounded bg-ink-100" />
          </div>

          <div className="rounded-2xl border border-ink-200/80 bg-white/95 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="space-y-1.5">
              <div className="h-3.5 w-28 rounded bg-ink-100" />
              <div className="h-3 w-20 rounded bg-ink-100/80" />
            </div>
            <div className="grid grid-cols-2 gap-4 pt-1">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="h-2.5 w-20 rounded bg-ink-100" />
                  <div className="h-4 w-24 rounded bg-ink-200/80" />
                  <div className="h-3 w-28 rounded bg-ink-100/80" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* People, Spending, Time & Flow Section Skeletons */}
      {["w-16", "w-20", "w-14", "w-14"].map((labelW, sIdx) => (
        <div key={sIdx} className="space-y-2">
          <div className={`h-3.5 ${labelW} rounded bg-ink-200/80`} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {[0, 1].map((cIdx) => (
              <div
                key={cIdx}
                className="rounded-2xl border border-ink-200/80 bg-white/95 p-4 sm:p-5 shadow-xs space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="h-3.5 w-32 rounded bg-ink-100" />
                  <div className="h-3 w-24 rounded bg-ink-100/80" />
                </div>
                <div className="h-44 w-full rounded-xl bg-ink-100/70" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
