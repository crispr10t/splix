import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Slim, horizontally scrollable section filter pill bar with right-edge overflow fade cue.
 * Auto-hides while fewer than 2 populated sections exist (e.g., Group 1 alone).
 */
export function SummaryFilterBar({
  sections = [],
  activeSection = "all",
  onSelectSection
}) {
  const navRef = useRef(null);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollCue = useCallback(() => {
    const el = navRef.current;
    if (!el) return;
    setCanScrollRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const el = navRef.current;
    if (!el) return undefined;
    updateScrollCue();

    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateScrollCue);
      ro.observe(el);
    }
    window.addEventListener("resize", updateScrollCue);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateScrollCue);
    };
  }, [sections.length, updateScrollCue]);

  if (!Array.isArray(sections) || sections.length < 2) {
    return null;
  }

  const pills = [{ id: "all", label: "All" }, ...sections];

  return (
    <div className="relative">
      <nav
        ref={navRef}
        onScroll={updateScrollCue}
        aria-label="Summary sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pr-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
      {canScrollRight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[hsl(var(--background))] to-transparent"
        />
      )}
    </div>
  );
}
