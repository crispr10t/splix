import { useId, useMemo, useState } from "react";
import NumberFlow from "@number-flow/react";
import { useReducedMotion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  XAxis,
  YAxis
} from "recharts";
import { getMoneyFlowProps } from "@/utils/format";

function canUseFinePointerHover() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export function SpendingTimelineCard({ timeline, currency }) {
  const prefersReducedMotion = useReducedMotion();
  const rawId = useId();
  const areaGradId = `timeline-area-${rawId.replace(/:/g, "")}`;

  const [mode, setMode] = useState("daily");
  const [pinnedKey, setPinnedKey] = useState(null);
  const [hoveredKey, setHoveredKey] = useState(null);

  const days = timeline?.days || [];

  const activeKey = useMemo(() => {
    const candidate = pinnedKey || hoveredKey;
    if (!candidate) return null;
    return days.some((d) => d.dateKey === candidate) ? candidate : null;
  }, [pinnedKey, hoveredKey, days]);

  const activeDay = useMemo(
    () => days.find((d) => d.dateKey === activeKey) || null,
    [days, activeKey]
  );

  if (!timeline?.show || days.length < 2) {
    return null;
  }

  const isDaily = mode === "daily";
  const inspectedDay = activeDay || (isDaily ? timeline.peakDay : days[days.length - 1]);
  const readoutMinor = isDaily
    ? inspectedDay?.dailyMinor || 0
    : inspectedDay?.cumulativeMinor || timeline.totalMinor;
  const readoutFlow = getMoneyFlowProps(readoutMinor, currency);

  const tickInterval = days.length > 7 ? Math.ceil(days.length / 6) - 1 : 0;

  function toggleDay(dateKey) {
    if (!dateKey) return;
    setPinnedKey((curr) => (curr === dateKey ? null : dateKey));
  }

  return (
    <section
      aria-label="Spending Timeline"
      className="md:col-span-2 flex flex-col rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0"
    >
      {/* Header + Segmented Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
          Spending Timeline
        </h3>

        <div
          role="group"
          aria-label="Timeline mode"
          className="inline-flex items-center rounded-lg bg-ink-100/80 p-0.5 text-[11px] font-semibold"
        >
          <button
            type="button"
            onClick={() => setMode("daily")}
            className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
              isDaily ? "bg-white text-ink-950 shadow-2xs" : "text-ink-600 hover:text-ink-900"
            }`}
          >
            Daily
          </button>
          <button
            type="button"
            onClick={() => setMode("cumulative")}
            className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
              !isDaily ? "bg-white text-ink-950 shadow-2xs" : "text-ink-600 hover:text-ink-900"
            }`}
          >
            Cumulative
          </button>
        </div>
      </div>

      {/* Fixed Readout Strip */}
      <div className="mt-2.5 pb-2.5 border-b border-ink-100 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 text-ink-600 min-w-0">
          {isDaily ? (
            <>
              <span className="font-semibold text-ink-900">
                {activeDay ? activeDay.label : `Peak · ${timeline.peakDay?.label || ""}`}
              </span>
              <span className="text-ink-400">&middot;</span>
              <span className="tabular-nums text-ink-500">
                {inspectedDay?.billCount || 0}{" "}
                {inspectedDay?.billCount === 1 ? "bill" : "bills"}
              </span>
            </>
          ) : (
            <>
              <span className="font-semibold text-ink-900">
                {activeDay
                  ? `Through ${activeDay.label}`
                  : `Total over ${timeline.daySpan} ${timeline.daySpan === 1 ? "day" : "days"}`}
              </span>
              {activeDay && (
                <>
                  <span className="text-ink-400">&middot;</span>
                  <span className="tabular-nums text-ink-500">
                    {activeDay.billCount} {activeDay.billCount === 1 ? "bill" : "bills"} that day
                  </span>
                </>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2 tabular-nums shrink-0">
          <strong className="text-sm font-bold text-ink-950">
            <NumberFlow
              value={readoutFlow.value}
              locales={readoutFlow.locales}
              format={readoutFlow.format}
              prefix={readoutFlow.prefix}
            />
          </strong>
          {pinnedKey && (
            <button
              type="button"
              onClick={() => setPinnedKey(null)}
              className="text-[11px] font-semibold text-leaf-700 hover:text-leaf-800 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Chart */}
      <div className="mt-3 h-48 sm:h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {isDaily ? (
            <BarChart
              data={days}
              margin={{ top: 8, right: 6, left: 6, bottom: 0 }}
              onClick={(state) => {
                const key = state?.activePayload?.[0]?.payload?.dateKey;
                if (key) toggleDay(key);
              }}
              onMouseMove={(state) => {
                if (!canUseFinePointerHover()) return;
                const key = state?.activePayload?.[0]?.payload?.dateKey;
                if (key && key !== hoveredKey) setHoveredKey(key);
              }}
              onMouseLeave={() => {
                if (!canUseFinePointerHover()) return;
                setHoveredKey(null);
              }}
            >
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                interval={tickInterval}
                tick={{ fill: "var(--color-ink-soft)", fontSize: 11 }}
              />
              <YAxis hide domain={[0, "dataMax"]} />
              <Bar
                dataKey="dailyDisplay"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
                isAnimationActive={!prefersReducedMotion}
                onClick={(entry) => {
                  const key = entry?.dateKey || entry?.payload?.dateKey;
                  if (key) toggleDay(key);
                }}
              >
                {days.map((day) => {
                  const isFocused = activeKey ? day.dateKey === activeKey : day.isPeak;
                  return (
                    <Cell
                      key={day.dateKey}
                      fill="var(--chart-1)"
                      fillOpacity={isFocused ? 1 : activeKey ? 0.25 : 0.42}
                      style={{ cursor: "pointer", transition: "fill-opacity 180ms ease" }}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          ) : (
            <AreaChart
              data={days}
              margin={{ top: 8, right: 8, left: 8, bottom: 0 }}
              onClick={(state) => {
                const key = state?.activePayload?.[0]?.payload?.dateKey;
                if (key) toggleDay(key);
              }}
              onMouseMove={(state) => {
                if (!canUseFinePointerHover()) return;
                const key = state?.activePayload?.[0]?.payload?.dateKey;
                if (key && key !== hoveredKey) setHoveredKey(key);
              }}
              onMouseLeave={() => {
                if (!canUseFinePointerHover()) return;
                setHoveredKey(null);
              }}
            >
              <defs>
                <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                interval={tickInterval}
                tick={{ fill: "var(--color-ink-soft)", fontSize: 11 }}
              />
              <YAxis hide domain={[0, "dataMax"]} />
              <Area
                type="monotone"
                dataKey="cumulativeDisplay"
                stroke="var(--chart-1)"
                strokeWidth={2.5}
                fill={`url(#${areaGradId})`}
                activeDot={{
                  r: 5,
                  fill: "var(--chart-1)",
                  stroke: "var(--color-sheet)",
                  strokeWidth: 2
                }}
                isAnimationActive={!prefersReducedMotion}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
