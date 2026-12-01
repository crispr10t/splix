/**
 * Slim, horizontally scrollable section filter pill bar.
 * Auto-hides while fewer than 2 populated sections exist (e.g., Group 1 alone).
 */
export function SummaryFilterBar({
  sections = [],
  activeSection = "all",
  onSelectSection
}) {
  if (!Array.isArray(sections) || sections.length < 2) {
    return null;
  }

  const pills = [{ id: "all", label: "All" }, ...sections];

  return (
    <nav
      aria-label="Summary sections"
      className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {pills.map((pill) => {
        const isActive = activeSection === pill.id;
        return (
          <button
            key={pill.id}
            type="button"
            onClick={() => onSelectSection?.(pill.id)}
            aria-pressed={isActive}
            className={`shrink-0 rounded-full px-2.5 sm:px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              isActive
                ? "bg-ink-900 text-white shadow-2xs"
                : "bg-white/90 text-ink-600 border border-ink-200/80 hover:text-ink-900 hover:border-ink-300"
            }`}
          >
            {pill.label}
          </button>
        );
      })}
    </nav>
  );
}
