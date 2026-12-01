export function SummarySection({ id, title, rightSlot = null, children }) {
  const headingId = `summary-section-${id}`;

  return (
    <section id={id} aria-labelledby={headingId} className="space-y-2 scroll-mt-24">
      <div className="flex items-center justify-between gap-2">
        <h2
          id={headingId}
          className="text-xs font-bold uppercase tracking-wider text-ink-500"
        >
          {title}
        </h2>
        {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
        {children}
      </div>
    </section>
  );
}
