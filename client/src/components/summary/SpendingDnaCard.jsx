import { useMemo, useState } from "react";
import NumberFlow from "@number-flow/react";
import { useReducedMotion } from "framer-motion";
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer
} from "recharts";
import { getMoneyFlowProps } from "@/utils/format";

function canUseFinePointerHover() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export function SpendingDnaCard({ spendingDna, currency, className = "" }) {
  const prefersReducedMotion = useReducedMotion();
  const [pinnedId, setPinnedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);

  const axes = spendingDna?.axes || [];

  const activeId = useMemo(() => {
    const candidate = pinnedId || hoveredId;
    if (candidate && axes.some((a) => a.id === candidate)) return candidate;
    return axes[0]?.id || null;
  }, [pinnedId, hoveredId, axes]);

  const activeAxis = useMemo(
    () => axes.find((a) => a.id === activeId) || axes[0] || null,
    [axes, activeId]
  );

  if (!spendingDna?.show || axes.length < 3) {
    return null;
  }

  const personalFlow = getMoneyFlowProps(activeAxis?.personalMinor || 0, currency);
  const avgFlow = getMoneyFlowProps(activeAxis?.groupAvgMinor || 0, currency);

  return (
    <section
      aria-label="Trip Spending DNA"
      className={`flex flex-col rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
          Trip Spending DNA
        </h3>
        <div className="flex items-center gap-3 text-[11px] font-medium text-ink-600">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: "var(--chart-1)" }}
            />
            <span>{spendingDna.compareName}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full border border-dashed shrink-0"
              style={{ borderColor: "var(--chart-neutral)" }}
            />
            <span>Group Avg</span>
          </span>
        </div>
      </div>

      {/* Fixed Readout Strip */}
      {activeAxis && (
        <div className="mt-2.5 pb-2.5 border-b border-ink-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 text-xs">
          <span className="font-semibold text-ink-900 truncate">{activeAxis.label}</span>
          <div className="flex items-center gap-2.5 tabular-nums shrink-0">
            <span className="text-ink-600">
              {spendingDna.isPersonal ? "You" : spendingDna.compareName}{" "}
              <strong className="font-semibold text-ink-950">
                <NumberFlow
                  value={personalFlow.value}
                  locales={personalFlow.locales}
                  format={personalFlow.format}
                  prefix={personalFlow.prefix}
                />
              </strong>
            </span>
            <span className="text-ink-300">|</span>
            <span className="text-ink-600">
              Avg{" "}
              <strong className="font-semibold text-ink-950">
                <NumberFlow
                  value={avgFlow.value}
                  locales={avgFlow.locales}
                  format={avgFlow.format}
                  prefix={avgFlow.prefix}
                />
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* Circle Radar Chart */}
      <div className="mt-2 h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="68%" data={axes}>
            <PolarGrid gridType="circle" stroke="var(--chart-grid)" />
            <PolarAngleAxis
              dataKey="shortLabel"
              tick={{ fill: "var(--color-ink-soft)", fontSize: 11, fontWeight: 500 }}
            />
            <Radar
              name="Group Avg"
              dataKey="groupAvgDisplay"
              stroke="var(--chart-neutral)"
              strokeWidth={1.75}
              strokeDasharray="4 3"
              fill="var(--chart-neutral)"
              fillOpacity={0.08}
              isAnimationActive={!prefersReducedMotion}
            />
            <Radar
              name={spendingDna.compareName}
              dataKey="personalDisplay"
              stroke="var(--chart-1)"
              strokeWidth={2.25}
              fill="var(--chart-1)"
              fillOpacity={0.22}
              isAnimationActive={!prefersReducedMotion}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Tap-to-inspect Category Axis Selector */}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
        {axes.map((axis) => {
          const isSelected = activeAxis?.id === axis.id;
          return (
            <button
              key={axis.id}
              type="button"
              onClick={() => setPinnedId((curr) => (curr === axis.id ? null : axis.id))}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse" && canUseFinePointerHover()) {
                  setHoveredId(axis.id);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse" && canUseFinePointerHover()) {
                  setHoveredId(null);
                }
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                isSelected
                  ? "bg-ink-100 text-ink-950 font-semibold"
                  : "text-ink-500 hover:bg-ink-50 hover:text-ink-800"
              }`}
            >
              {axis.shortLabel}
            </button>
          );
        })}
      </div>
    </section>
  );
}
