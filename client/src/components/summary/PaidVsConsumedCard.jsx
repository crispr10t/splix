import { useId, useMemo, useState } from "react";
import NumberFlow from "@number-flow/react";
import { ChevronDown } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  ResponsiveContainer,
  XAxis,
  YAxis
} from "recharts";
import { getMoneyFlowProps } from "@/utils/format";

const MAX_COLLAPSED_MEMBERS = 6;

function canUseFinePointerHover() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function truncateLabel(name = "", maxLen = 11) {
  const trimmed = String(name || "").trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1)}…`;
}

export function PaidVsConsumedCard({
  participantBreakdown = [],
  currency,
  selectedParticipantId = ""
}) {
  const prefersReducedMotion = useReducedMotion();
  const rawId = useId();
  const hatchPatternId = `share-hatch-${rawId.replace(/:/g, "")}`;

  const [showAll, setShowAll] = useState(false);
  const [pinnedId, setPinnedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);

  const hasMore = participantBreakdown.length > MAX_COLLAPSED_MEMBERS;
  const visibleMembers = useMemo(
    () =>
      showAll
        ? participantBreakdown
        : participantBreakdown.slice(0, MAX_COLLAPSED_MEMBERS),
    [participantBreakdown, showAll]
  );

  const activeId = useMemo(() => {
    const candidate = pinnedId || hoveredId;
    if (!candidate) return null;
    return participantBreakdown.some((m) => m.id === candidate) ? candidate : null;
  }, [pinnedId, hoveredId, participantBreakdown]);

  const activeMember = useMemo(
    () => participantBreakdown.find((m) => m.id === activeId) || null,
    [participantBreakdown, activeId]
  );

  const displayMember = activeMember || participantBreakdown[0] || null;
  const paidFlow = getMoneyFlowProps(displayMember?.paidMinor || 0, currency);
  const shareFlow = getMoneyFlowProps(displayMember?.consumedMinor || 0, currency);

  const chartHeight = Math.max(152, visibleMembers.length * 50);

  function toggleMember(id) {
    if (!id) return;
    setPinnedId((curr) => (curr === id ? null : id));
  }

  function renderMemberTick({ x, y, payload }) {
    const member = visibleMembers.find((m) => m.name === payload.value);
    const isActive = Boolean(activeId && member && activeId === member.id);
    const isCurrentUser = Boolean(
      selectedParticipantId && member && member.id === selectedParticipantId
    );
    const label = truncateLabel(payload.value, isCurrentUser ? 8 : 11);

    return (
      <g
        transform={`translate(${x},${y})`}
        style={{ cursor: member ? "pointer" : "default" }}
        onClick={() => member && toggleMember(member.id)}
      >
        <text x={-6} y={0} dy={4} textAnchor="end" fontSize={12}>
          <tspan
            fill={isActive ? "var(--color-ink)" : "var(--color-ink-soft)"}
            fontWeight={isActive || isCurrentUser ? 600 : 500}
          >
            {label}
          </tspan>
          {isCurrentUser && (
            <tspan
              fill="var(--color-ink-soft)"
              fillOpacity={0.62}
              fontSize={11}
              fontWeight={400}
            >
              {" (You)"}
            </tspan>
          )}
        </text>
      </g>
    );
  }

  /**
   * Custom Bar shape guarantees full-width --chart-track renders even when value === 0
   * (Recharts 3 skips default BarBackground for 0-width bars).
   */
  function renderTrackedBar({ fill, stroke, strokeWidth, isHatch }) {
    return function TrackedBarShape(props) {
      const { x, y, width, height, background, payload } = props;
      const memberId = payload?.id;
      const isDimmed = Boolean(activeId && memberId && activeId !== memberId);
      const opacity = isDimmed ? 0.34 : 1;

      const trackX = background?.x ?? x;
      const trackY = background?.y ?? y;
      const trackWidth = background?.width ?? 0;
      const trackHeight = background?.height ?? height;

      return (
        <g
          style={{ cursor: memberId ? "pointer" : "default" }}
          onClick={(e) => {
            e.stopPropagation();
            if (memberId) toggleMember(memberId);
          }}
        >
          {trackWidth > 0 && trackHeight > 0 && (
            <rect
              x={trackX}
              y={trackY}
              width={trackWidth}
              height={trackHeight}
              rx={6}
              ry={6}
              fill="var(--chart-track)"
            />
          )}
          {width > 0 && height > 0 && (
            <Rectangle
              x={x}
              y={y}
              width={width}
              height={height}
              radius={[0, 6, 6, 0]}
              fill={fill}
              stroke={stroke}
              strokeWidth={strokeWidth || 0}
              fillOpacity={opacity}
              strokeOpacity={isHatch ? opacity : undefined}
              style={{ transition: "fill-opacity 180ms ease, stroke-opacity 180ms ease" }}
            />
          )}
        </g>
      );
    };
  }

  return (
    <section
      aria-label="Paid vs. Consumed"
      className="flex flex-col rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0"
    >
      {/* Header + Compact Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
          Paid vs. Consumed
        </h3>

        <div className="flex items-center gap-3 text-[11px] font-medium text-ink-600">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-[3px] shrink-0"
              style={{ backgroundColor: "var(--chart-1)" }}
            />
            <span>Paid</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="10" height="10" viewBox="0 0 10 10" className="rounded-[3px] shrink-0" aria-hidden="true">
              <defs>
                <pattern
                  id={`${hatchPatternId}-legend`}
                  width="4"
                  height="4"
                  patternTransform="rotate(45 0 0)"
                  patternUnits="userSpaceOnUse"
                >
                  <rect width="4" height="4" fill="var(--chart-neutral)" fillOpacity="0.2" />
                  <line x1="0" y1="0" x2="0" y2="4" stroke="var(--chart-neutral)" strokeWidth="2" strokeOpacity="0.68" />
                </pattern>
              </defs>
              <rect
                width="10"
                height="10"
                rx="2"
                fill={`url(#${hatchPatternId}-legend)`}
                stroke="var(--chart-neutral)"
                strokeWidth="1"
              />
            </svg>
            <span>Share</span>
          </span>
        </div>
      </div>

      {/* Flat Hairline-Separated Tap-to-Inspect Readout Strip (2 lines on <640px, 1 line on sm+) */}
      {displayMember && (
        <div className="mt-2.5 pb-2.5 border-b border-ink-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 text-xs">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-ink-900 truncate">
                {displayMember.name}
              </span>
              {selectedParticipantId === displayMember.id && (
                <span className="text-[11px] text-ink-400 shrink-0">(You)</span>
              )}
              {!activeMember && (
                <span className="text-[10px] font-medium text-ink-400 shrink-0">
                  &middot; Top payer
                </span>
              )}
            </div>
            {pinnedId && (
              <button
                type="button"
                onClick={() => setPinnedId(null)}
                className="sm:hidden text-[11px] font-semibold text-leaf-700 hover:text-leaf-800 cursor-pointer shrink-0"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 tabular-nums shrink-0">
            <span className="text-ink-600">
              Paid{" "}
              <strong className="font-semibold text-ink-950">
                <NumberFlow
                  value={paidFlow.value}
                  locales={paidFlow.locales}
                  format={paidFlow.format}
                  prefix={paidFlow.prefix}
                />
              </strong>
            </span>
            <span className="text-ink-300">|</span>
            <span className="text-ink-600">
              Share{" "}
              <strong className="font-semibold text-ink-950">
                <NumberFlow
                  value={shareFlow.value}
                  locales={shareFlow.locales}
                  format={shareFlow.format}
                  prefix={shareFlow.prefix}
                />
              </strong>
            </span>
            {pinnedId && (
              <button
                type="button"
                onClick={() => setPinnedId(null)}
                className="hidden sm:inline ml-0.5 text-[11px] font-semibold text-leaf-700 hover:text-leaf-800 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {/* Horizontal Grouped / Duotone Bar Chart */}
      <div className="mt-2.5 w-full" style={{ height: chartHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={visibleMembers}
            margin={{ top: 4, right: 8, left: 0, bottom: 4 }}
            barGap={4}
            barCategoryGap="24%"
            onClick={(state) => {
              const id = state?.activePayload?.[0]?.payload?.id;
              if (id) toggleMember(id);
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
                id={hatchPatternId}
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="6" fill="var(--chart-neutral)" fillOpacity="0.18" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke="var(--chart-neutral)"
                  strokeWidth="2.5"
                  strokeOpacity="0.65"
                />
              </pattern>
            </defs>

            <CartesianGrid
              horizontal={false}
              stroke="var(--chart-grid)"
              strokeDasharray="3 3"
            />
            <XAxis type="number" hide domain={[0, "dataMax"]} />
            <YAxis
              type="category"
              dataKey="name"
              width={98}
              axisLine={false}
              tickLine={false}
              tick={renderMemberTick}
            />

            <Bar
              dataKey="paidDisplay"
              name="Paid"
              fill="var(--chart-1)"
              barSize={12}
              isAnimationActive={!prefersReducedMotion}
              shape={renderTrackedBar({ fill: "var(--chart-1)" })}
            />

            <Bar
              dataKey="consumedDisplay"
              name="Share"
              fill={`url(#${hatchPatternId})`}
              barSize={12}
              isAnimationActive={!prefersReducedMotion}
              shape={renderTrackedBar({
                fill: `url(#${hatchPatternId})`,
                stroke: "var(--chart-neutral)",
                strokeWidth: 1,
                isHatch: true
              })}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {hasMore && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="mt-2 inline-flex items-center justify-center gap-1 self-center rounded-lg px-3 py-1.5 text-xs font-semibold text-leaf-700 hover:bg-ink-50 transition-colors cursor-pointer"
        >
          <span>
            {showAll ? "Show top 6" : `Show all ${participantBreakdown.length} members`}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              showAll ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
    </section>
  );
}
