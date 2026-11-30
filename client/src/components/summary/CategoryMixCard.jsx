import { useMemo, useState } from "react";
import NumberFlow from "@number-flow/react";
import { useReducedMotion } from "framer-motion";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { getMoneyFlowProps, money } from "@/utils/format";

function canUseFinePointerHover() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export function CategoryMixCard({ categories = [], totalSpendMinor = 0, currency }) {
  const prefersReducedMotion = useReducedMotion();
  const [pinnedId, setPinnedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);

  const activeId = useMemo(() => {
    const candidate = pinnedId || hoveredId;
    if (!candidate) return null;
    return categories.some((c) => c.id === candidate) ? candidate : null;
  }, [pinnedId, hoveredId, categories]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === activeId) || null,
    [categories, activeId]
  );

  const centerMinor = activeCategory ? activeCategory.amountMinor : totalSpendMinor;
  const centerFlow = getMoneyFlowProps(centerMinor, currency);

  function toggleCategory(id) {
    setPinnedId((curr) => (curr === id ? null : id));
  }

  function formatSlicePercent(item) {
    if (item.amountMinor > 0 && item.percent === 0) return "<1%";
    return `${item.percent}%`;
  }

  return (
    <section
      aria-label="Category Mix"
      className="flex flex-col rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
          Category Mix
        </h3>
        {pinnedId ? (
          <button
            type="button"
            onClick={() => setPinnedId(null)}
            className="text-[11px] font-semibold text-leaf-700 hover:text-leaf-800 cursor-pointer"
          >
            Reset
          </button>
        ) : (
          <span className="text-[11px] text-ink-400 md:hidden">Tap to inspect</span>
        )}
      </div>

      <div className="mt-3.5 flex flex-1 flex-col md:flex-row md:items-center gap-4">
        {categories.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-10 text-xs text-ink-400">
            No categorized spending yet
          </div>
        ) : (
          <>
            {/* Donut container */}
            <div className="relative mx-auto md:mx-0 h-44 w-44 md:h-36 md:w-36 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categories}
                    dataKey="value"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius="70%"
                    outerRadius="90%"
                    paddingAngle={categories.length > 1 ? 3 : 0}
                    cornerRadius={categories.length > 1 ? 5 : 0}
                    stroke="none"
                    isAnimationActive={!prefersReducedMotion}
                    onClick={(entry) => {
                      const id = entry?.id || entry?.payload?.id;
                      if (id) toggleCategory(id);
                    }}
                    onMouseEnter={(entry) => {
                      if (!canUseFinePointerHover()) return;
                      const id = entry?.id || entry?.payload?.id;
                      if (id) setHoveredId(id);
                    }}
                    onMouseLeave={() => {
                      if (!canUseFinePointerHover()) return;
                      setHoveredId(null);
                    }}
                  >
                    {categories.map((entry) => {
                      const isDimmed = Boolean(activeId && activeId !== entry.id);
                      return (
                        <Cell
                          key={entry.id}
                          fill={entry.colorVar}
                          fillOpacity={isDimmed ? 0.32 : 1}
                          style={{
                            cursor: "pointer",
                            outline: "none",
                            transition: "fill-opacity 180ms ease"
                          }}
                        />
                      );
                    })}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>

              {/* Fixed center readout */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                <span className="max-w-full truncate text-[11px] font-medium text-ink-500">
                  {activeCategory ? activeCategory.shortLabel : "Total Spend"}
                </span>
                <span className="mt-0.5 text-lg sm:text-xl font-bold text-ink-950 tabular-nums tracking-tight leading-tight">
                  <NumberFlow
                    value={centerFlow.value}
                    locales={centerFlow.locales}
                    format={centerFlow.format}
                    prefix={centerFlow.prefix}
                  />
                </span>
                <span className="mt-0.5 text-[10px] font-medium text-ink-400 tabular-nums">
                  {activeCategory
                    ? `${formatSlicePercent(activeCategory)} of total`
                    : `${categories.length} ${categories.length === 1 ? "category" : "categories"}`}
                </span>
              </div>
            </div>

            {/* Tappable breakdown legend: below donut on mobile, beside on desktop */}
            <div className="flex-1 min-w-0 space-y-1">
              {categories.map((item) => {
                const isActive = activeId === item.id;
                const isDimmed = Boolean(activeId && !isActive);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleCategory(item.id)}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "mouse") setHoveredId(item.id);
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType === "mouse") setHoveredId(null);
                    }}
                    aria-pressed={pinnedId === item.id}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                      isActive
                        ? "border-ink-300 bg-ink-50"
                        : "border-transparent hover:bg-ink-50/70"
                    } ${isDimmed ? "opacity-55" : "opacity-100"}`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.colorVar }}
                      />
                      <span className="text-xs font-medium text-ink-800 leading-snug">
                        {item.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                      <span className="text-xs font-semibold text-ink-900">
                        {money(item.amountMinor, currency)}
                      </span>
                      <span className="w-7 text-right text-[11px] font-medium text-ink-400">
                        {formatSlicePercent(item)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
