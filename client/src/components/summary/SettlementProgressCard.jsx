import { useMemo } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { money } from "@/utils/format";

export function SettlementProgressCard({ settlementProgress, currency }) {
  const {
    settledTotalMinor = 0,
    remainingTotalMinor = 0,
    totalObligationMinor = 0,
    progressPercent = 0,
    isAllSettled = false,
    pendingCount = 0,
    rawDebtCount = 0,
    simplifiedCount = 0,
    showSimplification = false
  } = settlementProgress || {};

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const clearedText = money(settledTotalMinor, currency);
      const remainingText = money(remainingTotalMinor, currency);

      return {
        tooltip: {
          trigger: "item",
          formatter: () =>
            [
              `<div style="font-weight:600;margin-bottom:3px">${progressPercent}% settled</div>`,
              `<div>Cleared: <span style="font-weight:600">${clearedText}</span></div>`,
              `<div>Remaining: <span style="font-weight:600">${remainingText}</span></div>`,
              `<div style="opacity:0.85">Pending transfers: ${pendingCount}</div>`
            ].join("")
        },
        series: [
          {
            type: "gauge",
            startAngle: 180,
            endAngle: 0,
            min: 0,
            max: 100,
            center: ["50%", "74%"],
            radius: "116%",
            splitNumber: 4,
            axisLine: {
              roundCap: true,
              lineStyle: {
                width: 14,
                color: [[1, tokens.track]]
              }
            },
            progress: {
              show: progressPercent > 0,
              width: 14,
              roundCap: true,
              itemStyle: {
                color: tokens.owed
              }
            },
            axisTick: {
              show: true,
              splitNumber: 4,
              length: 4,
              distance: 18,
              lineStyle: {
                color: tokens.grid,
                width: 1
              }
            },
            splitLine: {
              show: true,
              length: 7,
              distance: 18,
              lineStyle: {
                color: tokens.grid,
                width: 1.5
              }
            },
            axisLabel: { show: false },
            pointer: { show: false },
            anchor: { show: false },
            title: {
              show: true,
              offsetCenter: [0, "-2%"],
              fontSize: 11,
              fontWeight: 500,
              fontFamily: tokens.fontFamily,
              color: tokens.axisText
            },
            detail: {
              valueAnimation: true,
              offsetCenter: [0, "-28%"],
              fontSize: 28,
              fontWeight: 700,
              fontFamily: tokens.fontFamily,
              color: tokens.valueText,
              formatter: "{value}%"
            },
            data: [
              {
                value: progressPercent,
                name: isAllSettled ? "All Settled" : "Settled"
              }
            ]
          }
        ]
      };
    },
    [settledTotalMinor, remainingTotalMinor, progressPercent, isAllSettled, pendingCount, currency]
  );

  const rightSlot = isAllSettled ? (
    <span
      className="text-xs font-semibold tabular-nums"
      style={{ color: "var(--status-owed)" }}
    >
      All settled
    </span>
  ) : (
    <span className="text-xs font-medium text-ink-500 tabular-nums">
      {pendingCount} {pendingCount === 1 ? "transfer" : "transfers"} left
    </span>
  );

  const footerText =
    totalObligationMinor > 0
      ? `${money(settledTotalMinor, currency)} of ${money(totalObligationMinor, currency)} cleared`
      : "No transfers needed";

  return (
    <SummaryChartCard
      title="Settlement Progress"
      subtitle="Transfers cleared"
      rightSlot={rightSlot}
    >
      <div className="flex flex-col items-center justify-between h-full">
        <div className="w-full">
          <EChart
            option={option}
            height={176}
            ariaLabel={`Settlement progress: ${progressPercent}% settled, ${footerText}`}
          />
        </div>

        <div className="mt-1 text-center space-y-0.5">
          <p className="text-xs font-medium text-ink-700 tabular-nums">
            {footerText}
          </p>
          {showSimplification && (
            <p className="text-[11px] text-ink-400 tabular-nums">
              Splix simplified {rawDebtCount} debts → {simplifiedCount}{" "}
              {simplifiedCount === 1 ? "transfer" : "transfers"}
            </p>
          )}
        </div>
      </div>
    </SummaryChartCard>
  );
}
