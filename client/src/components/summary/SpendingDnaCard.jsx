import { useMemo } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { compactMoney, money } from "@/utils/format";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatSignedDeltaLabel(deltaMinor, currency) {
  const absMinor = Math.abs(Math.round(Number(deltaMinor || 0)));
  if (absMinor <= 50) return compactMoney(0, currency);
  const sign = deltaMinor > 0 ? "+" : "-";
  if (absMinor >= 1000000) {
    return `${sign}${compactMoney(absMinor, currency)}`;
  }
  const roundedWholeMinor = Math.round(absMinor / 100) * 100;
  return `${sign}${money(roundedWholeMinor, currency)}`;
}

export function SpendingDnaCard({ spendingDna, currency = "INR" }) {
  const { show = false, compareName = "You", axes = [] } = spendingDna || {};

  const chartHeight = useMemo(
    () => Math.max(168, axes.length * 40 + 28),
    [axes.length]
  );

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const minVal = Math.min(0, ...axes.map((a) => a.delta));
      const maxVal = Math.max(0, ...axes.map((a) => a.delta));
      const totalSpan = Math.max(100, maxVal - minVal);

      const axisMin =
        minVal < 0 ? Math.min(minVal * 1.48, minVal - totalSpan * 0.36) : 0;
      const axisMax =
        maxVal > 0
          ? Math.max(maxVal * 1.38, maxVal + totalSpan * 0.28)
          : Math.max(100, Math.abs(minVal) * 0.18);

      return {
        animationDuration: 380,
        animationDurationUpdate: 380,
        grid: {
          top: 8,
          right: 14,
          bottom: 8,
          left: 6,
          containLabel: true
        },
        tooltip: {
          trigger: "axis",
          axisPointer: {
            type: "shadow",
            z: 0,
            shadowStyle: {
              color: tokens.valueText,
              opacity: 0.045
            }
          },
          formatter: (params) => {
            const first = Array.isArray(params) ? params[0] : params;
            const byAxisValue = axes.findIndex(
              (a) => a.shortLabel === first?.axisValue
            );
            const item = axes[byAxisValue >= 0 ? byAxisValue : first?.dataIndex];
            if (!item) return "";

            const absDiff = money(Math.abs(item.deltaMinor), currency);
            const isNeutral = Math.abs(item.deltaMinor) <= 50;
            const isAbove = item.deltaMinor > 50;
            const diffColor = isNeutral
              ? tokens.tooltipText
              : isAbove
              ? tokens.chart2
              : tokens.tooltipPositive;
            const diffText = isNeutral
              ? money(0, currency)
              : `${isAbove ? "+" : "-"}${absDiff}`;

            return [
              `<div style="font-weight:600;margin-bottom:4px">${escapeHtml(item.shortLabel)}</div>`,
              `<div style="display:flex;justify-content:space-between;gap:14px"><span>${escapeHtml(
                compareName
              )}</span><span style="font-weight:600">${money(
                item.personalMinor,
                currency
              )}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:14px"><span>Group Avg</span><span style="font-weight:600">${money(
                item.groupAvgMinor,
                currency
              )}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px;padding-top:3px;border-top:1px solid ${tokens.tooltipBorder}"><span>Diff</span><span style="font-weight:600;color:${diffColor}">${diffText}</span></div>`
            ].join("");
          }
        },
        xAxis: {
          type: "value",
          min: axisMin,
          max: axisMax,
          splitNumber: 4,
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: {
            lineStyle: {
              color: tokens.grid,
              width: 1,
              type: "dashed"
            }
          },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 10.5,
            rotate: 0,
            hideOverlap: true,
            formatter: (val) =>
              Math.abs(val) < 0.01
                ? compactMoney(0, currency)
                : compactMoney(Math.round(val * 100), currency)
          }
        },
        yAxis: {
          type: "category",
          inverse: true,
          data: axes.map((a) => a.shortLabel),
          axisLine: {
            show: true,
            onZero: true,
            lineStyle: {
              color: tokens.grid,
              width: 1.5
            }
          },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11,
            fontWeight: 500,
            margin: 10,
            width: 84,
            overflow: "truncate"
          }
        },
        series: [
          {
            id: "category-delta-bars",
            name: "Delta",
            type: "bar",
            z: 3,
            barWidth: 12,
            data: axes.map((a) => {
              const isAbove = a.deltaMinor > 50;
              const isBelow = a.deltaMinor < -50;
              const barColor = isAbove
                ? tokens.chart2
                : isBelow
                ? tokens.chart1
                : tokens.neutral;
              const radius = isAbove
                ? [0, 5, 5, 0]
                : isBelow
                ? [5, 0, 0, 5]
                : 3;

              return {
                value: Math.abs(a.deltaMinor) <= 50 ? 0 : a.delta,
                itemStyle: {
                  color: barColor,
                  borderRadius: radius
                },
                emphasis: {
                  focus: "none",
                  itemStyle: {
                    color: barColor,
                    opacity: 1
                  }
                },
                label: {
                  show: true,
                  position: isBelow ? "left" : "right",
                  distance: 6,
                  color: tokens.axisText,
                  fontFamily: tokens.fontFamily,
                  fontSize: 11,
                  fontWeight: 600,
                  textBorderWidth: 0,
                  formatter: () => formatSignedDeltaLabel(a.deltaMinor, currency)
                }
              };
            })
          }
        ]
      };
    },
    [axes, compareName, currency]
  );

  if (!show || axes.length < 3) return null;

  const rightSlot = (
    <div className="flex items-center gap-3 text-[11px] font-medium text-ink-500 pt-0.5">
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: "var(--chart-2)" }}
          aria-hidden="true"
        />
        <span>Above avg</span>
      </span>
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: "var(--chart-1)" }}
          aria-hidden="true"
        />
        <span>Below avg</span>
      </span>
    </div>
  );

  return (
    <SummaryChartCard
      title="Your Spend vs. Avg"
      subtitle="Your share minus group average"
      rightSlot={rightSlot}
    >
      <div className="flex flex-col justify-center h-full">
        <EChart
          option={option}
          height={chartHeight}
          ariaLabel="Horizontal diverging bar chart showing your category spend minus the group average"
        />
      </div>
    </SummaryChartCard>
  );
}
