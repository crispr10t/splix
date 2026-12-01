export function SummaryChartCard({
  title,
  subtitle,
  rightSlot = null,
  children,
  className = "",
  ariaLabel
}) {
  return (
    <section
      aria-label={ariaLabel || title}
      className={`flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 mb-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink-900 leading-tight">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-ink-400 leading-tight">
              {subtitle}
            </p>
          )}
        </div>
        {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}
