import { useMemo, useState } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { withColorAlpha } from "@/lib/echartsTheme";
import { compactMoney, money } from "@/utils/format";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildAxisDayIndices(days) {
  const count = days.length;
  if (count <= 6) {
    return new Set(days.map((_, i) => i));
  }
  const indices = new Set([0, count - 1]);
  const step = Math.ceil((count - 1) / 4);
  for (let i = step; i < count - 1; i += step) {
    if (count - 1 - i >= Math.max(1, Math.floor(step / 2))) {
      indices.add(i);
    }
  }
  return indices;
}

export function SpendOverTimeCard({ spendOverTime, currency = "INR", className = "" }) {
  const [mode, setMode] = useState("daily");

  const days = useMemo(
    () => (Array.isArray(spendOverTime?.days) ? spendOverTime.days : []),
    [spendOverTime]
  );

  const visibleTickIndices = useMemo(() => buildAxisDayIndices(days), [days]);

  const totalBills = useMemo(
    () => days.reduce((sum, day) => sum + (day.billCount || 0), 0),
    [days]
  );

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const isCumulative = mode === "cumulative";
      const lineColor = tokens.chart1;
      const labels = days.map((d) => d.label);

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
            const day = days[first?.dataIndex];
            if (!day) return "";

            const amountMinor = isCumulative ? day.cumulativeMinor : day.dailyMinor;
            const valueLabel = isCumulative ? "Cumulative spend" : "Daily spend";
            const peakTag =
              !isCumulative && day.isPeak
                ? `<span style="margin-left:6px;font-size:10px;font-weight:700;color:${tokens.tooltipPositive};text-transform:uppercase;">Peak</span>`
                : "";
            const topBillLine = day.topBillTitle
              ? `<div style="margin-top:4px;font-size:11px;opacity:0.8;">Top bill: <span style="font-weight:500;opacity:1;">${escapeHtml(day.topBillTitle)}</span></div>`
              : "";

            return `
              <div style="min-width:168px;">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
                  <span style="font-weight:700;color:${tokens.tooltipText};">${escapeHtml(day.label)}</span>
                  ${peakTag}
                </div>
                <div style="display:flex;justify-content:space-between;gap:12px;">
                  <span style="opacity:0.8;">${valueLabel}</span>
                  <span style="font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(money(amountMinor, currency))}</span>
                </div>
                <div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px;">
                  <span style="opacity:0.8;">Bills</span>
                  <span style="font-weight:600;font-variant-numeric:tabular-nums;">${day.billCount}</span>
                </div>
                ${
                  isCumulative
                    ? `<div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px;">
                        <span style="opacity:0.8;">That day</span>
                        <span style="font-variant-numeric:tabular-nums;">${escapeHtml(money(day.dailyMinor, currency))}</span>
                      </div>`
                    : ""
                }
                ${topBillLine}
              </div>
            `;
          }
        },
        xAxis: {
          type: "category",
          boundaryGap: true,
          data: labels,
          axisLine: {
            lineStyle: { color: tokens.grid }
          },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11,
            interval: 0,
            hideOverlap: true,
            formatter: (value, index) => (visibleTickIndices.has(index) ? value : "")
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
            formatter: (val) => compactMoney(Math.round(val * 100), currency)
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
            name: isCumulative ? "Cumulative" : "Daily",
            type: "line",
            smooth: false,
            symbol: "circle",
            symbolSize: (value, params) => {
              const day = days[params?.dataIndex];
              if (!isCumulative && day?.isPeak) return 9;
              if (isCumulative && params?.dataIndex === days.length - 1) return 8;
              return 6;
            },
            itemStyle: {
              color: lineColor,
              borderColor: tokens.surface,
              borderWidth: 2
            },
            lineStyle: {
              color: lineColor,
              width: 2.5
            },
            areaStyle: {
              color: {
                type: "linear",
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: withColorAlpha(lineColor, 0.16) },
                  { offset: 1, color: withColorAlpha(lineColor, 0.01) }
                ]
              }
            },
            emphasis: {
              focus: "none",
              scale: 1.25,
              itemStyle: {
                color: lineColor,
                borderColor: tokens.surface,
                borderWidth: 2
              }
            },
            data: days.map((day) => ({
              value: isCumulative ? day.cumulativeAmount : day.dailyAmount
            }))
          }
        ]
      };
    },
    [days, mode, currency, visibleTickIndices]
  );

  if (!spendOverTime?.show || days.length < 2) {
    return null;
  }

  return (
    <SummaryChartCard
      title="Spend Over Time"
      subtitle={`${days.length} active days · ${totalBills} ${totalBills === 1 ? "bill" : "bills"}`}
      className={className}
      rightSlot={
        <div
          className="inline-flex rounded-full bg-ink-100/90 p-0.5 border border-ink-200/70"
          role="group"
          aria-label="Spend Over Time mode"
        >
          {[
            { id: "daily", label: "Daily" },
            { id: "cumulative", label: "Cumulative" }
          ].map((opt) => {
            const active = mode === opt.id;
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
      }
    >
      <EChart
        option={option}
        height={212}
        notMerge
        ariaLabel="Line chart showing group spend over active days"
      />
    </SummaryChartCard>
  );
}
