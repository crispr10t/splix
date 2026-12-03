import { useMemo } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { withColorAlpha } from "@/lib/echartsTheme";
import { compactMoney, money } from "@/utils/format";

const WEEKDAY_HEADERS = ["M", "T", "W", "T", "F", "S", "S"];

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildIntensitySpec(entries, maxVal) {
  const nonZero = entries
    .map((e) => e.dailyAmount)
    .filter((v) => v > 0)
    .sort((a, b) => a - b);

  if (nonZero.length === 0) {
    return { mode: "none", darkThreshold: Infinity };
  }
  if (nonZero.length < 2 || nonZero[0] === maxVal) {
    return { mode: "single", darkThreshold: 0 };
  }
  const q33 = nonZero[Math.floor((nonZero.length - 1) * 0.33)];
  const q66 = nonZero[Math.floor((nonZero.length - 1) * 0.66)];
  if (q33 > 0 && q66 > q33 && q66 < maxVal) {
    return {
      mode: "four",
      q33,
      q66,
      darkThreshold: q33
    };
  }
  return {
    mode: "two",
    maxVal,
    darkThreshold: maxVal - 0.0001
  };
}

function buildMonthGrids(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return [];

  const entryByDate = new Map(entries.map((e) => [e.dateKey, e]));
  const monthKeys = Array.from(new Set(entries.map((e) => e.dateKey.slice(0, 7)))).sort();

  return monthKeys.map((monthKey) => {
    const [yearStr, monthStr] = monthKey.split("-");
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;
    const firstDate = new Date(year, monthIndex, 1);
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const startCol = (firstDate.getDay() + 6) % 7; // Monday = 0 .. Sunday = 6
    const weekRows = Math.ceil((startCol + daysInMonth) / 7);
    const monthLabel = firstDate.toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric"
    });

    const cells = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const slot = startCol + (day - 1);
      const col = slot % 7;
      const row = Math.floor(slot / 7);
      const dateKey = `${monthKey}-${String(day).padStart(2, "0")}`;
      const match = entryByDate.get(dateKey);
      const cellDate = new Date(year, monthIndex, day);
      cells.push({
        col,
        row,
        day,
        dateKey,
        dateLabel:
          match?.label ||
          cellDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        dailyMinor: match?.dailyMinor ?? 0,
        dailyAmount: match?.dailyAmount ?? 0,
        billCount: match?.billCount ?? 0,
        topBillTitle: match?.topBillTitle ?? ""
      });
    }

    return {
      monthKey,
      monthLabel,
      weekRows,
      cells
    };
  });
}

function MonthCalendarGrid({
  month,
  intensitySpec,
  currency,
  showMonthHeader
}) {
  const height = 28 + month.weekRows * 38;

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;

      let pieces = [
        { lte: 0, color: tokens.track },
        { gt: 0, color: tokens.chart1 }
      ];
      if (intensitySpec.mode === "four") {
        pieces = [
          { lte: 0, color: tokens.track },
          { gt: 0, lte: intensitySpec.q33, color: withColorAlpha(tokens.chart1, 0.34) },
          { gt: intensitySpec.q33, lte: intensitySpec.q66, color: withColorAlpha(tokens.chart1, 0.68) },
          { gt: intensitySpec.q66, color: tokens.chart1 }
        ];
      } else if (intensitySpec.mode === "two") {
        pieces = [
          { lte: 0, color: tokens.track },
          { gt: 0, lt: intensitySpec.maxVal, color: withColorAlpha(tokens.chart1, 0.42) },
          { gte: intensitySpec.maxVal, color: tokens.chart1 }
        ];
      }

      return {
        animationDuration: 320,
        grid: {
          top: 24,
          right: 2,
          bottom: 4,
          left: 2,
          containLabel: false
        },
        tooltip: {
          position: "top",
          formatter: (params) => {
            const d = params?.data?.meta;
            if (!d) return "";

            if (d.dailyMinor <= 0) {
              return `
                <div style="min-width:140px;">
                  <div style="font-weight:700;color:${tokens.tooltipText};margin-bottom:3px;">${escapeHtml(d.dateLabel)}</div>
                  <div style="display:flex;justify-content:space-between;gap:12px;">
                    <span style="opacity:0.8;">${escapeHtml(money(0, currency))}</span>
                    <span style="opacity:0.7;">No expenses</span>
                  </div>
                </div>
              `;
            }

            const topBill = d.topBillTitle
              ? `<div style="margin-top:4px;font-size:11px;opacity:0.82;">Top: <span style="font-weight:500;opacity:1;">${escapeHtml(d.topBillTitle)}</span></div>`
              : "";

            return `
              <div style="min-width:156px;">
                <div style="font-weight:700;color:${tokens.tooltipText};margin-bottom:4px;">${escapeHtml(d.dateLabel)}</div>
                <div style="display:flex;justify-content:space-between;gap:12px;">
                  <span style="opacity:0.8;">Day spend</span>
                  <span style="font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(money(d.dailyMinor, currency))}</span>
                </div>
                <div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px;">
                  <span style="opacity:0.8;">Bills</span>
                  <span style="font-weight:600;font-variant-numeric:tabular-nums;">${d.billCount}</span>
                </div>
                ${topBill}
              </div>
            `;
          }
        },
        visualMap: {
          type: "piecewise",
          dimension: 2,
          show: false,
          pieces
        },
        xAxis: {
          type: "category",
          position: "top",
          data: WEEKDAY_HEADERS,
          splitArea: { show: false },
          splitLine: { show: false },
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11,
            fontWeight: 600,
            margin: 8
          }
        },
        yAxis: {
          type: "category",
          inverse: true,
          show: false,
          data: Array.from({ length: month.weekRows }, (_, i) => String(i))
        },
        series: [
          {
            type: "heatmap",
            data: month.cells.map((cell) => {
              const isDarkTile =
                cell.dailyAmount > intensitySpec.darkThreshold && cell.dailyAmount > 0;
              return {
                value: [cell.col, cell.row, cell.dailyAmount, cell.day],
                meta: cell,
                label: {
                  show: true,
                  position: "inside",
                  color: isDarkTile
                    ? tokens.tooltipText
                    : cell.dailyMinor > 0
                    ? tokens.valueText
                    : tokens.axisText,
                  fontFamily: tokens.fontFamily,
                  fontSize: 11,
                  fontWeight: cell.dailyMinor > 0 ? 600 : 500,
                  formatter: () => String(cell.day)
                }
              };
            }),
            itemStyle: {
              borderRadius: 8,
              borderColor: tokens.surface,
              borderWidth: 4
            },
            emphasis: {
              focus: "none",
              itemStyle: {
                borderColor: tokens.chart1,
                borderWidth: 2,
                shadowBlur: 6,
                shadowColor: withColorAlpha(tokens.chart1, 0.25)
              }
            }
          }
        ]
      };
    },
    [month, intensitySpec, currency]
  );

  return (
    <div className="w-[274px] sm:w-[292px] mx-auto">
      {showMonthHeader && (
        <div className="text-xs font-semibold text-ink-700 text-center mb-1">
          {month.monthLabel}
        </div>
      )}
      <EChart
        option={option}
        height={height}
        notMerge
        ariaLabel={`${month.monthLabel} daily spend calendar grid`}
      />
    </div>
  );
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

  const months = useMemo(() => buildMonthGrids(entries), [entries]);
  const intensitySpec = useMemo(
    () =>
      buildIntensitySpec(entries, Math.max(1, calendarHeatmap?.maxDailyAmount || 0)),
    [entries, calendarHeatmap]
  );

  if (
    !calendarHeatmap?.show ||
    (calendarHeatmap.spanDays || 0) < 14 ||
    months.length === 0
  ) {
    return null;
  }

  const headerTitle =
    months.length === 1 ? `Spend Calendar · ${months[0].monthLabel}` : "Spend Calendar";

  const intensityKey = (
    <div
      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-500 pt-0.5"
      aria-label="Spend intensity legend from Less to More"
    >
      <span>Less</span>
      <span
        className="h-2.5 w-2.5 rounded-[3px] shrink-0"
        style={{ backgroundColor: "var(--chart-track)" }}
        aria-hidden="true"
      />
      <span
        className="h-2.5 w-2.5 rounded-[3px] shrink-0"
        style={{ backgroundColor: "var(--chart-1)", opacity: 0.36 }}
        aria-hidden="true"
      />
      <span
        className="h-2.5 w-2.5 rounded-[3px] shrink-0"
        style={{ backgroundColor: "var(--chart-1)", opacity: 0.68 }}
        aria-hidden="true"
      />
      <span
        className="h-2.5 w-2.5 rounded-[3px] shrink-0"
        style={{ backgroundColor: "var(--chart-1)" }}
        aria-hidden="true"
      />
      <span>More</span>
    </div>
  );

  return (
    <SummaryChartCard
      title={headerTitle}
      subtitle={`${calendarHeatmap.spanDays}-day activity · Peak ${compactMoney(calendarHeatmap.maxDailyMinor || 0, currency)}/day`}
      rightSlot={intensityKey}
      className={className}
    >
      {months.length === 1 ? (
        <div className="grid grid-cols-1 md:grid-cols-[292px,1fr] gap-5 md:gap-8 items-center py-0.5">
          <div className="w-full flex justify-center md:justify-start">
            <MonthCalendarGrid
              month={months[0]}
              intensitySpec={intensitySpec}
              currency={currency}
              showMonthHeader={false}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-1 gap-3.5 border-t md:border-t-0 md:border-l border-ink-100 pt-3.5 md:pt-0 md:pl-7">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">
                Active days
              </p>
              <p className="mt-0.5 text-sm sm:text-base font-semibold text-ink-950 tabular-nums">
                {calendarHeatmap.activeDaysCount ?? 0} of {calendarHeatmap.spanDays}
              </p>
            </div>

            {calendarHeatmap.peakDay && (
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">
                  Peak day
                </p>
                <p className="mt-0.5 text-sm sm:text-base font-semibold text-ink-950 tabular-nums truncate">
                  {calendarHeatmap.peakDay.label} ·{" "}
                  {compactMoney(calendarHeatmap.peakDay.dailyMinor, currency)}
                </p>
                <p className="text-[11px] text-ink-500 tabular-nums">
                  {calendarHeatmap.peakDay.billCount}{" "}
                  {calendarHeatmap.peakDay.billCount === 1 ? "bill" : "bills"}
                </p>
              </div>
            )}

            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">
                Avg on active days
              </p>
              <p className="mt-0.5 text-sm sm:text-base font-semibold text-ink-950 tabular-nums">
                {compactMoney(calendarHeatmap.avgActiveDayMinor || 0, currency)}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start justify-items-center py-0.5">
          {months.map((month) => (
            <MonthCalendarGrid
              key={month.monthKey}
              month={month}
              intensitySpec={intensitySpec}
              currency={currency}
              showMonthHeader
            />
          ))}
        </div>
      )}
    </SummaryChartCard>
  );
}
