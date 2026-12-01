import { useMemo, useState } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { getCurrencySymbol, money } from "@/utils/format";

function formatCompactAxisCurrency(value, symbol) {
  const num = Number(value || 0);
  if (num === 0) return `${symbol}0`;
  const spacing = symbol.length > 1 ? " " : "";
  if (num >= 1000) {
    const k = num / 1000;
    const formatted = Number.isInteger(k) ? String(k) : k.toFixed(1).replace(/\.0$/, "");
    return `${symbol}${spacing}${formatted}k`;
  }
  return `${symbol}${spacing}${Math.round(num)}`;
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function PaidVsConsumedCard({ paidVsConsumed = [], currency = "INR" }) {
  const [showAll, setShowAll] = useState(false);

  const hasOverflow = paidVsConsumed.length > 8;
  const visibleRows = useMemo(
    () => (hasOverflow && !showAll ? paidVsConsumed.slice(0, 8) : paidVsConsumed),
    [paidVsConsumed, hasOverflow, showAll]
  );

  const currencySymbol = useMemo(() => getCurrencySymbol(currency), [currency]);
  const chartHeight = useMemo(
    () => Math.max(140, visibleRows.length * 42 + 32),
    [visibleRows.length]
  );

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const categories = visibleRows.map((r) => r.displayName);
      const maxVal = visibleRows.reduce(
        (m, r) => Math.max(m, r.paid, r.consumed),
        0
      );

      return {
        animationDuration: 360,
        grid: {
          top: 8,
          right: 16,
          bottom: 4,
          left: 4,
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
            const byAxisValue = visibleRows.findIndex(
              (r) => r.displayName === first?.axisValue
            );
            const row =
              visibleRows[byAxisValue >= 0 ? byAxisValue : first?.dataIndex];
            if (!row) return "";

            const absGap = money(Math.abs(row.netGapMinor), currency);
            const isNeutral = Math.abs(row.netGapMinor) <= 5;
            const isSurplus = row.netGapMinor > 5;
            const gapColor = isNeutral
              ? tokens.tooltipText
              : isSurplus
              ? tokens.tooltipPositive
              : tokens.tooltipNegative;
            const gapText = isNeutral
              ? money(0, currency)
              : `${isSurplus ? "+" : "-"}${absGap}`;

            const lines = [
              `<div style="font-weight:600;margin-bottom:4px">${escapeHtml(row.displayName)}</div>`,
              `<div style="display:flex;justify-content:space-between;gap:14px"><span>Paid</span><span style="font-weight:600">${money(row.paidMinor, currency)}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:14px"><span>Share</span><span style="font-weight:600">${money(row.consumedMinor, currency)}</span></div>`,
              `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px;padding-top:3px;border-top:1px solid ${tokens.tooltipBorder}"><span>Before settlements</span><span style="font-weight:600;color:${gapColor}">${gapText}</span></div>`
            ];

            if (row.settledDeltaMinor && Math.abs(row.settledDeltaMinor) > 0) {
              const afterMinor = row.afterSettlementsMinor;
              const isAfterEven = Math.abs(afterMinor) <= 5;
              const isAfterSurplus = afterMinor > 5;
              const afterColor = isAfterEven
                ? tokens.tooltipText
                : isAfterSurplus
                ? tokens.tooltipPositive
                : tokens.tooltipNegative;
              const afterText = isAfterEven
                ? "Settled"
                : `${isAfterSurplus ? "+" : "-"}${money(Math.abs(afterMinor), currency)}`;
              lines.push(
                `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px"><span style="opacity:0.85">After settlements</span><span style="font-weight:600;color:${afterColor}">${afterText}</span></div>`
              );
            }

            return lines.join("");
          }
        },
        xAxis: {
          type: "value",
          min: 0,
          max: maxVal > 0 ? undefined : 100,
          splitNumber: 3,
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
            fontSize: 11,
            rotate: 0,
            hideOverlap: true,
            formatter: (val) => formatCompactAxisCurrency(val, currencySymbol)
          }
        },
        yAxis: {
          type: "category",
          inverse: true,
          data: categories,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11,
            margin: 10,
            width: 96,
            overflow: "truncate"
          }
        },
        series: [
          {
            name: "Paid",
            type: "bar",
            z: 3,
            barWidth: 9,
            barGap: "24%",
            barCategoryGap: "36%",
            showBackground: true,
            backgroundStyle: {
              color: tokens.track,
              borderRadius: [0, 4, 4, 0]
            },
            itemStyle: {
              color: tokens.chart1,
              borderRadius: [0, 4, 4, 0]
            },
            emphasis: {
              focus: "none",
              itemStyle: {
                color: tokens.chart1,
                opacity: 1
              }
            },
            data: visibleRows.map((r) => r.paid)
          },
          {
            name: "Share",
            type: "bar",
            z: 3,
            barWidth: 9,
            barGap: "24%",
            barCategoryGap: "36%",
            showBackground: true,
            backgroundStyle: {
              color: tokens.track,
              borderRadius: [0, 4, 4, 0]
            },
            itemStyle: {
              color: tokens.neutral,
              borderRadius: [0, 4, 4, 0]
            },
            emphasis: {
              focus: "none",
              itemStyle: {
                color: tokens.neutral,
                opacity: 1
              }
            },
            data: visibleRows.map((r) => r.consumed)
          }
        ]
      };
    },
    [visibleRows, currency, currencySymbol]
  );

  const rightSlot = (
    <div className="flex items-center gap-3 text-[11px] font-medium text-ink-500 pt-0.5">
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: "var(--chart-1)" }}
          aria-hidden="true"
        />
        <span>Paid</span>
      </span>
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: "var(--chart-neutral)" }}
          aria-hidden="true"
        />
        <span>Share</span>
      </span>
    </div>
  );

  return (
    <SummaryChartCard
      title="Paid vs. Consumed"
      subtitle="Paid vs. personal share"
      rightSlot={rightSlot}
    >
      <div className="flex flex-col justify-between h-full">
        <EChart
          option={option}
          height={chartHeight}
          ariaLabel="Horizontal grouped bar chart comparing each member's paid total versus consumed share"
        />

        {hasOverflow && (
          <div className="mt-1.5 flex justify-end">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-xs font-semibold text-leaf-700 hover:text-leaf-800 transition-colors cursor-pointer"
            >
              {showAll ? "Show top 8" : `Show all ${paidVsConsumed.length}`}
            </button>
          </div>
        )}
      </div>
    </SummaryChartCard>
  );
}
