import { useMemo } from "react";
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

export function CalendarHeatmapCard({
  calendarHeatmap,
  currency = "INR",
  className = ""
}) {
  const entries = useMemo(
    () => (Array.isArray(calendarHeatmap?.entries) ? calendarHeatmap.entries : []),
    [calendarHeatmap]
  );

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const maxVal = Math.max(1, calendarHeatmap?.maxDailyAmount || 0);

      const nonZero = entries
        .map((e) => e.dailyAmount)
        .filter((v) => v > 0)
        .sort((a, b) => a - b);
      const q33 = nonZero.length > 0 ? nonZero[Math.floor((nonZero.length - 1) * 0.33)] : 0;
      const q66 = nonZero.length > 0 ? nonZero[Math.floor((nonZero.length - 1) * 0.66)] : 0;

      let pieces = [
        { lte: 0, color: tokens.track },
        { gt: 0, color: tokens.chart1 }
      ];
      if (nonZero.length >= 2 && nonZero[0] < maxVal) {
        if (q33 > 0 && q66 > q33 && q66 < maxVal) {
          pieces = [
            { lte: 0, color: tokens.track },
            { gt: 0, lte: q33, color: withColorAlpha(tokens.chart1, 0.38) },
            { gt: q33, lte: q66, color: withColorAlpha(tokens.chart1, 0.68) },
            { gt: q66, color: tokens.chart1 }
          ];
        } else {
          pieces = [
            { lte: 0, color: tokens.track },
            { gt: 0, lt: maxVal, color: withColorAlpha(tokens.chart1, 0.48) },
            { gte: maxVal, color: tokens.chart1 }
          ];
        }
      }

      return {
        animationDuration: 360,
        tooltip: {
          position: "top",
          formatter: (params) => {
            const val = Array.isArray(params?.value) ? params.value : [];
            const entry = entries[params?.dataIndex];
            const dateLabel = entry?.label || val[0] || "";
            const dailyMinor = entry?.dailyMinor ?? Math.round(Number(val[1] || 0) * 100);
            const billCount = entry?.billCount ?? Number(val[2] || 0);
            const topBill = entry?.topBillTitle
              ? `<div style="margin-top:4px;font-size:11px;opacity:0.8;">Top: <span style="font-weight:500;opacity:1;">${escapeHtml(entry.topBillTitle)}</span></div>`
              : "";

            return `
              <div style="min-width:156px;">
                <div style="font-weight:700;color:${tokens.tooltipText};margin-bottom:4px;">${escapeHtml(dateLabel)}</div>
                <div style="display:flex;justify-content:space-between;gap:12px;">
                  <span style="opacity:0.8;">Day spend</span>
                  <span style="font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(money(dailyMinor, currency))}</span>
                </div>
                <div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px;">
                  <span style="opacity:0.8;">Bills</span>
                  <span style="font-weight:600;font-variant-numeric:tabular-nums;">${billCount}</span>
                </div>
                ${topBill}
              </div>
            `;
          }
        },
        visualMap: {
          type: "piecewise",
          dimension: 1,
          show: false,
          pieces
        },
        calendar: {
          top: 26,
          left: 28,
          right: 12,
          bottom: 8,
          cellSize: ["auto", 16],
          orient: "horizontal",
          range: [calendarHeatmap.minDate, calendarHeatmap.maxDate],
          splitLine: {
            show: true,
            lineStyle: {
              color: tokens.grid,
              width: 1,
              type: "solid"
            }
          },
          itemStyle: {
            color: tokens.track,
            borderColor: tokens.surface,
            borderWidth: 2,
            borderRadius: 3
          },
          yearLabel: { show: false },
          monthLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11
          },
          dayLabel: {
            firstDay: 1,
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 10
          }
        },
        series: [
          {
            type: "heatmap",
            coordinateSystem: "calendar",
            data: entries.map((e) => [e.dateKey, e.dailyAmount, e.billCount]),
            emphasis: {
              focus: "none",
              itemStyle: {
                borderColor: tokens.valueText,
                borderWidth: 1.5
              }
            }
          }
        ]
      };
    },
    [calendarHeatmap, entries, currency]
  );

  if (
    !calendarHeatmap?.show ||
    (calendarHeatmap.spanDays || 0) < 14 ||
    entries.length === 0
  ) {
    return null;
  }

  return (
    <SummaryChartCard
      title="Spend Calendar"
      subtitle={`${calendarHeatmap.spanDays}-day activity heatmap · Peak ${compactMoney(calendarHeatmap.maxDailyMinor || 0, currency)}/day`}
      className={className}
    >
      <EChart
        option={option}
        height={172}
        notMerge
        ariaLabel="Calendar heatmap showing daily group spend across weeks"
      />
    </SummaryChartCard>
  );
}
