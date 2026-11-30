import { useId, useMemo, useState } from "react";
import NumberFlow from "@number-flow/react";
import { useReducedMotion } from "framer-motion";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  XAxis,
  YAxis
} from "recharts";
import { getCurrencySymbol, getMoneyFlowProps } from "@/utils/format";

function canUseFinePointerHover() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export function BillSizeCard({ billSizes, currency }) {
  const prefersReducedMotion = useReducedMotion();
  const rawId = useId();
  const hatchId = `bill-size-hatch-${rawId.replace(/:/g, "")}`;

  const [pinnedId, setPinnedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);

  const sym = getCurrencySymbol(currency);
  const labelMap = {
    lt250: `<${sym}250`,
    "250to1k": `${sym}250–1k`,
    "1kto5k": `${sym}1k–5k`,
    "5kplus": `${sym}5k+`
  };

  const buckets = useMemo(
    () =>
      (billSizes?.buckets || []).map((b) => ({
        ...b,
        label: labelMap[b.id] || b.id
      })),
    [billSizes, sym]
  );

  const defaultBucket = useMemo(() => {
    if (!buckets.length) return null;
    return buckets.reduce((best, curr) => (curr.count > best.count ? curr : best), buckets[0]);
  }, [buckets]);

  const activeId = useMemo(() => {
    const candidate = pinnedId || hoveredId;
    if (candidate && buckets.some((b) => b.id === candidate)) return candidate;
    return null;
  }, [pinnedId, hoveredId, buckets]);

  const inspectedBucket = useMemo(
    () => buckets.find((b) => b.id === activeId) || defaultBucket,
    [buckets, activeId, defaultBucket]
  );

  const totalFlow = getMoneyFlowProps(inspectedBucket?.totalMinor || 0, currency);

  return (
    <section
      aria-label="Bill Size Distribution"
      className="flex flex-col rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
          Bill Size Distribution
        </h3>
        {pinnedId && (
          <button
            type="button"
            onClick={() => setPinnedId(null)}
            className="text-[11px] font-semibold text-leaf-700 hover:text-leaf-800 cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {inspectedBucket && (
        <div className="mt-2.5 pb-2.5 border-b border-ink-100 flex items-center justify-between gap-2 text-xs">
          <span className="text-ink-600 tabular-nums truncate">
            <strong className="font-semibold text-ink-900">{inspectedBucket.count}</strong>{" "}
            {inspectedBucket.count === 1 ? "bill" : "bills"} in{" "}
            <strong className="font-semibold text-ink-900">{inspectedBucket.label}</strong>
          </span>
          <strong className="font-bold text-ink-950 tabular-nums shrink-0">
            <NumberFlow
              value={totalFlow.value}
              locales={totalFlow.locales}
              format={totalFlow.format}
              prefix={totalFlow.prefix}
            />
          </strong>
        </div>
      )}

      <div className="mt-2 h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={buckets}
            margin={{ top: 20, right: 6, left: 6, bottom: 0 }}
            onClick={(state) => {
              const id = state?.activePayload?.[0]?.payload?.id;
              if (id) setPinnedId((curr) => (curr === id ? null : id));
            }}
            onMouseMove={(state) => {
              if (!canUseFinePointerHover()) return;
              const id = state?.activePayload?.[0]?.payload?.id;
              if (id && id !== hoveredId) setHoveredId(id);
            }}
            onMouseLeave={() => {
              if (!canUseFinePointerHover()) return;
              setHoveredId(null);
            }}
          >
            <defs>
              <pattern
                id={hatchId}
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="6" fill="var(--chart-1)" fillOpacity="0.2" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke="var(--chart-1)"
                  strokeWidth="2.25"
                  strokeOpacity="0.72"
                />
              </pattern>
            </defs>

            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--color-ink-soft)", fontSize: 11, fontWeight: 500 }}
            />
            <YAxis hide domain={[0, "dataMax"]} />

            <Bar
              dataKey="count"
              fill={`url(#${hatchId})`}
              stroke="var(--chart-1)"
              strokeWidth={1.25}
              radius={[6, 6, 0, 0]}
              maxBarSize={42}
              isAnimationActive={!prefersReducedMotion}
              onClick={(entry) => {
                const id = entry?.id || entry?.payload?.id;
                if (id) setPinnedId((curr) => (curr === id ? null : id));
              }}
            >
              <LabelList
                dataKey="count"
                position="top"
                fill="var(--color-ink-soft)"
                fontSize={11}
                fontWeight={600}
              />
              {buckets.map((b) => {
                const isDimmed = Boolean(activeId && activeId !== b.id);
                return (
                  <Cell
                    key={b.id}
                    fill={`url(#${hatchId})`}
                    stroke="var(--chart-1)"
                    fillOpacity={isDimmed ? 0.3 : 1}
                    strokeOpacity={isDimmed ? 0.35 : 1}
                    style={{ cursor: "pointer", transition: "fill-opacity 180ms ease" }}
                  />
                );
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
