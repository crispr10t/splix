import { useCallback, useMemo, useState } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { getPersonColorByIndex, withColorAlpha } from "@/lib/echartsTheme";
import { compactMoney, money } from "@/utils/format";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatSignedRupeeCompact(val, currency) {
  const minor = Math.round(Number(val || 0) * 100);
  if (Math.abs(minor) < 50) return compactMoney(0, currency);
  return `${minor > 0 ? "+" : "-"}${compactMoney(Math.abs(minor), currency)}`;
}

function formatSignedMoney(minor, currency) {
  const rounded = Math.round(Number(minor || 0));
  if (rounded === 0) return money(0, currency);
  return `${rounded > 0 ? "+" : "-"}${money(Math.abs(rounded), currency)}`;
}

function buildStepAxisTicks(steps) {
  const len = steps.length;
  const visible = new Set([0]);
  if (len <= 1) return visible;
  visible.add(len - 1);

  if (len <= 6) {
    for (let i = 0; i < len; i++) visible.add(i);
    return visible;
  }

  const maxTicks = 5;
  const minGap = Math.max(2, Math.floor((len - 1) / (maxTicks - 1)));
  let lastAdded = 0;

  for (let i = 1; i < len - 1; i++) {
    const prevLabel = steps[i - 1]?.label;
    const currLabel = steps[i]?.label;
    const labelChanged = currLabel && currLabel !== prevLabel;
    const farEnough = i - lastAdded >= minGap;
    const roomBeforeEnd = len - 1 - i >= Math.max(2, Math.floor(minGap * 0.7));

    if (farEnough && roomBeforeEnd && (labelChanged || i - lastAdded >= minGap + 1)) {
      visible.add(i);
      lastAdded = i;
    }
  }
  return visible;
}

export function RunningBalanceCard({
  runningBalance,
  currency = "INR",
  className = ""
}) {
  const hasJustYou = Boolean(
    runningBalance?.hasJustYou && runningBalance?.justYou?.points?.length >= 2
  );
  const everyone = runningBalance?.everyone || null;
  const [mode, setMode] = useState(hasJustYou ? "justYou" : "everyone");
  const [hiddenMemberIds, setHiddenMemberIds] = useState(() => new Set());

  const effectiveMode =
    mode === "justYou" && hasJustYou
      ? "justYou"
      : everyone
      ? "everyone"
      : "justYou";

  const justYouPoints = useMemo(
    () => runningBalance?.justYou?.points || [],
    [runningBalance]
  );

  const visibleMembers = useMemo(() => {
    const list = everyone?.members || [];
    const active = list.filter((m) => !hiddenMemberIds.has(m.id));
    return active.length > 0 ? active : list;
  }, [everyone, hiddenMemberIds]);

  const toggleMember = useCallback(
    (memberId) => {
      const list = everyone?.members || [];
      setHiddenMemberIds((prev) => {
        const next = new Set(prev);
        if (next.has(memberId)) {
          next.delete(memberId);
          return next;
        }
        // Keep at least one member line visible
        const remainingCount = list.filter((m) => !next.has(m.id) && m.id !== memberId).length;
        if (remainingCount === 0) return prev;
        next.add(memberId);
        return next;
      });
    },
    [everyone]
  );

  const justYouTicks = useMemo(
    () => buildStepAxisTicks(justYouPoints),
    [justYouPoints]
  );
  const everyoneTicks = useMemo(
    () => buildStepAxisTicks(everyone?.events || []),
    [everyone]
  );

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;

      if (effectiveMode === "justYou") {
        const xLabels = justYouPoints.map((p) => p.label);
        const netValues = justYouPoints.map((p) => p.net);
        const dataMax = Math.max(0, ...netValues);
        const dataMin = Math.min(0, ...netValues);
        const hasCross = dataMax > 0 && dataMin < 0;
        const zeroStop = hasCross ? dataMax / (dataMax - dataMin) : dataMin >= 0 ? 1 : 0;

        const lineColor = hasCross
          ? {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: tokens.owed },
                { offset: Math.max(0.001, zeroStop - 0.001), color: tokens.owed },
                { offset: Math.min(0.999, zeroStop + 0.001), color: tokens.owe },
                { offset: 1, color: tokens.owe }
              ]
            }
          : dataMin >= 0
          ? tokens.owed
          : tokens.owe;

        const areaColor = hasCross
          ? {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: withColorAlpha(tokens.owed, 0.18) },
                { offset: Math.max(0.001, zeroStop - 0.001), color: withColorAlpha(tokens.owed, 0.03) },
                { offset: Math.min(0.999, zeroStop + 0.001), color: withColorAlpha(tokens.owe, 0.03) },
                { offset: 1, color: withColorAlpha(tokens.owe, 0.18) }
              ]
            }
          : dataMin >= 0
          ? {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: withColorAlpha(tokens.owed, 0.18) },
                { offset: 1, color: withColorAlpha(tokens.owed, 0.02) }
              ]
            }
          : {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: withColorAlpha(tokens.owe, 0.02) },
                { offset: 1, color: withColorAlpha(tokens.owe, 0.18) }
              ]
            };

        return {
          animationDuration: 360,
          animationDurationUpdate: 360,
          grid: {
            top: 14,
            right: 12,
            bottom: 8,
            left: 6,
            containLabel: true
          },
          tooltip: {
            trigger: "axis",
            axisPointer: {
              type: "line",
              lineStyle: {
                color: tokens.grid,
                width: 1,
                type: "dashed"
              }
            },
            formatter: (params) => {
              const first = Array.isArray(params) ? params[0] : params;
              const point = justYouPoints[first?.dataIndex];
              if (!point) return "";

              const netColor =
                point.netMinor > 0
                  ? tokens.tooltipPositive
                  : point.netMinor < 0
                  ? tokens.tooltipNegative
                  : tokens.tooltipText;
              const deltaColor =
                point.deltaMinor > 0
                  ? tokens.tooltipPositive
                  : point.deltaMinor < 0
                  ? tokens.tooltipNegative
                  : tokens.tooltipText;
              const impactRow =
                point.kind !== "start"
                  ? `<div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px;">
                      <span style="opacity:0.8;">Event delta</span>
                      <span style="font-weight:600;font-variant-numeric:tabular-nums;color:${deltaColor};">${escapeHtml(formatSignedMoney(point.deltaMinor, currency))}</span>
                    </div>`
                  : "";

              return `
                <div style="min-width:176px;">
                  <div style="font-weight:700;color:${tokens.tooltipText};margin-bottom:2px;">${escapeHtml(point.title)}</div>
                  <div style="font-size:11px;opacity:0.75;margin-bottom:5px;">${escapeHtml(point.label)}</div>
                  ${impactRow}
                  <div style="display:flex;justify-content:space-between;gap:12px;margin-top:3px;border-top:1px solid ${tokens.tooltipBorder};padding-top:4px;">
                    <span style="opacity:0.8;">Running net</span>
                    <span style="font-weight:700;font-variant-numeric:tabular-nums;color:${netColor};">${escapeHtml(formatSignedMoney(point.netMinor, currency))}</span>
                  </div>
                </div>
              `;
            }
          },
          xAxis: {
            type: "category",
            boundaryGap: true,
            data: xLabels,
            axisLine: {
              onZero: false,
              lineStyle: { color: tokens.grid }
            },
            axisTick: { show: false },
            axisLabel: {
              color: tokens.axisText,
              fontFamily: tokens.fontFamily,
              fontSize: 11,
              interval: 0,
              hideOverlap: true,
              formatter: (value, index) => (justYouTicks.has(index) ? value : "")
            }
          },
          yAxis: {
            type: "value",
            splitNumber: 4,
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: {
              color: tokens.axisText,
              fontFamily: tokens.fontFamily,
              fontSize: 11,
              formatter: (val) => formatSignedRupeeCompact(val, currency)
            },
            splitLine: {
              lineStyle: {
                color: tokens.grid,
                type: "dashed"
              }
            }
          },
          series: [
            {
              name: "Your net balance",
              type: "line",
              smooth: false,
              symbol: "circle",
              symbolSize: (val, params) =>
                params?.dataIndex === justYouPoints.length - 1 ? 8 : 5,
              itemStyle: {
                color: (p) =>
                  p.value > 0 ? tokens.owed : p.value < 0 ? tokens.owe : tokens.neutral,
                borderColor: tokens.surface,
                borderWidth: 2
              },
              lineStyle: {
                color: lineColor,
                width: 2.5
              },
              areaStyle: {
                origin: 0,
                color: areaColor
              },
              emphasis: {
                focus: "none",
                scale: 1.25
              },
              markLine: {
                silent: true,
                symbol: ["none", "none"],
                lineStyle: {
                  color: tokens.axisText,
                  width: 1,
                  type: "dashed",
                  opacity: 0.5
                },
                label: { show: false },
                data: [{ yAxis: 0 }]
              },
              data: netValues
            }
          ]
        };
      }

      const events = everyone?.events || [];
      const xLabels = events.map((ev) => ev.label);

      return {
        animationDuration: 360,
        animationDurationUpdate: 360,
        grid: {
          top: 14,
          right: 12,
          bottom: 8,
          left: 6,
          containLabel: true
        },
        tooltip: {
          trigger: "axis",
          axisPointer: {
            type: "line",
            lineStyle: {
              color: tokens.grid,
              width: 1,
              type: "dashed"
            }
          },
          formatter: (params) => {
            const first = Array.isArray(params) ? params[0] : params;
            const stepIdx = first?.dataIndex ?? -1;
            const step = events[stepIdx];
            if (!step) return "";

            const rows = [...visibleMembers]
              .map((m) => ({
                member: m,
                netMinor: m.valuesMinor[stepIdx] ?? 0,
                color: getPersonColorByIndex(m.colorIndex, tokens)
              }))
              .sort((a, b) => b.netMinor - a.netMinor)
              .map((row) => {
                const netColor =
                  row.netMinor > 0
                    ? tokens.tooltipPositive
                    : row.netMinor < 0
                    ? tokens.tooltipNegative
                    : tokens.tooltipText;
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;line-height:1.5;">
                    <span style="display:inline-flex;align-items:center;gap:6px;min-width:0;">
                      <span style="width:7px;height:7px;border-radius:9999px;background:${row.color};flex-shrink:0;"></span>
                      <span style="font-weight:${row.member.isCurrentUser ? 700 : 500};">${escapeHtml(row.member.displayName)}</span>
                    </span>
                    <span style="font-weight:700;font-variant-numeric:tabular-nums;color:${netColor};">${escapeHtml(formatSignedMoney(row.netMinor, currency))}</span>
                  </div>
                `;
              })
              .join("");

            return `
              <div style="min-width:196px;">
                <div style="font-weight:700;color:${tokens.tooltipText};margin-bottom:2px;">${escapeHtml(step.title)}</div>
                <div style="font-size:11px;opacity:0.75;margin-bottom:6px;border-bottom:1px solid ${tokens.tooltipBorder};padding-bottom:4px;">${escapeHtml(step.label)}</div>
                ${rows}
              </div>
            `;
          }
        },
        xAxis: {
          type: "category",
          boundaryGap: true,
          data: xLabels,
          axisLine: {
            onZero: false,
            lineStyle: { color: tokens.grid }
          },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11,
            interval: 0,
            hideOverlap: true,
            formatter: (value, index) => (everyoneTicks.has(index) ? value : "")
          }
        },
        yAxis: {
          type: "value",
          splitNumber: 4,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11,
            formatter: (val) => formatSignedRupeeCompact(val, currency)
          },
          splitLine: {
            lineStyle: {
              color: tokens.grid,
              type: "dashed"
            }
          }
        },
        series: visibleMembers.map((member, idx) => {
          const color = getPersonColorByIndex(member.colorIndex, tokens);
          return {
            name: member.displayName,
            type: "line",
            smooth: false,
            symbol: "circle",
            symbolSize: 5,
            showSymbol: false,
            itemStyle: {
              color,
              borderColor: tokens.surface,
              borderWidth: 1.5
            },
            lineStyle: {
              color,
              width: member.isCurrentUser ? 2.6 : 1.9
            },
            emphasis: {
              focus: "none",
              lineStyle: {
                color,
                width: 3
              },
              itemStyle: {
                color,
                borderColor: tokens.surface,
                borderWidth: 2
              }
            },
            markLine:
              idx === 0
                ? {
                    silent: true,
                    symbol: ["none", "none"],
                    lineStyle: {
                      color: tokens.axisText,
                      width: 1,
                      type: "dashed",
                      opacity: 0.5
                    },
                    label: { show: false },
                    data: [{ yAxis: 0 }]
                  }
                : undefined,
            data: member.values
          };
        })
      };
    },
    [effectiveMode, justYouPoints, justYouTicks, everyone, everyoneTicks, visibleMembers, currency]
  );

  if (!runningBalance?.show) {
    return null;
  }

  const subtitle =
    effectiveMode === "justYou"
      ? "Your cumulative net balance"
      : everyone?.isCapped
      ? `Top 6 of ${everyone.totalMemberCount} members`
      : "All members' cumulative net balance";

  return (
    <SummaryChartCard
      title="Running Balance"
      subtitle={subtitle}
      className={className}
      rightSlot={
        hasJustYou ? (
          <div
            className="inline-flex rounded-full bg-ink-100/90 p-0.5 border border-ink-200/70"
            role="group"
            aria-label="Running Balance perspective"
          >
            {[
              { id: "justYou", label: "Just You" },
              { id: "everyone", label: "Everyone" }
            ].map((opt) => {
              const active = effectiveMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMode(opt.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-white text-ink-900 shadow-xs"
                      : "text-ink-500 hover:text-ink-800"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : null
      }
    >
      <EChart
        option={option}
        height={212}
        notMerge
        ariaLabel={
          effectiveMode === "justYou"
            ? "Line chart showing your running net balance over group events"
            : "Multi-line chart showing every member's running net balance over group events"
        }
      />

      {effectiveMode === "everyone" && (everyone?.members?.length || 0) > 0 && (
        <div
          className="mt-2 pt-2 border-t border-ink-100 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5"
          role="group"
          aria-label="Toggle members in running balance chart"
        >
          {everyone.members.map((member) => {
            const hidden = hiddenMemberIds.has(member.id);
            return (
              <button
                key={member.id}
                type="button"
                aria-pressed={!hidden}
                onClick={() => toggleMember(member.id)}
                className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md text-[11px] transition-opacity cursor-pointer ${
                  hidden ? "opacity-40 line-through" : "opacity-100 hover:bg-ink-100/70"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: member.colorVar }}
                  aria-hidden="true"
                />
                <span className={member.isCurrentUser ? "font-semibold text-ink-900" : "text-ink-600"}>
                  {member.displayName}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </SummaryChartCard>
  );
}
