export function SplitStyleCard({ splitStyles }) {
  if (!splitStyles || splitStyles.total === 0) {
    return null;
  }

  const { total, items } = splitStyles;
  const activeSegments = items.filter((item) => item.count > 0);

  return (
    <section
      aria-label="Split Style"
      className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
          Split Style
        </h3>
        <span className="text-[11px] text-ink-400 tabular-nums">
          {total} {total === 1 ? "bill" : "bills"}
        </span>
      </div>

      {/* Slim Segmented Progress Strip */}
      <div className="my-auto py-4">
        <div
          className="h-3.5 w-full rounded-full overflow-hidden flex gap-0.5"
          style={{ backgroundColor: "var(--chart-track)" }}
          role="img"
          aria-label={activeSegments
            .map((s) => `${s.count} ${s.label} (${s.percent}%)`)
            .join(", ")}
        >
          {activeSegments.map((seg) => (
            <div
              key={seg.id}
              className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
              style={{
                width: `${(seg.count / total) * 100}%`,
                backgroundColor: seg.colorVar
              }}
            />
          ))}
        </div>
      </div>

      {/* Pill-less Legend Counts */}
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-ink-600 tabular-nums">
        {items.map((item) => (
          <span key={item.id} className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{
                backgroundColor: item.colorVar,
                opacity: item.count > 0 ? 1 : 0.3
              }}
            />
            <span>
              <strong className="font-semibold text-ink-900">{item.count}</strong>{" "}
              {item.label}{" "}
              <span className="text-ink-400">({item.percent}%)</span>
            </span>
          </span>
        ))}
      </div>
    </section>
  );
}
