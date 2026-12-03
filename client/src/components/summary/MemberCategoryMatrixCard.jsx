import { useEffect, useMemo, useState } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { withColorAlpha } from "@/lib/echartsTheme";
import { formatWholeCompactMoney } from "@/lib/summaryStats";
import { money } from "@/utils/format";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildMatrixIntensityPieces(maxAmount, tokens) {
  if (maxAmount <= 0) {
    return {
      darkThreshold: 0,
      pieces: [
        { lte: 0, color: tokens.track },
        { gt: 0, color: tokens.chart1 }
      ]
    };
  }

  const p25 = maxAmount * 0.25;
  const p52 = maxAmount * 0.52;
  const p78 = maxAmount * 0.78;

  return {
    darkThreshold: p52,
    pieces: [
      { lte: 0, color: tokens.track },
      { gt: 0, lte: p25, color: withColorAlpha(tokens.chart1, 0.24) },
      { gt: p25, lte: p52, color: withColorAlpha(tokens.chart1, 0.48) },
      { gt: p52, lte: p78, color: withColorAlpha(tokens.chart1, 0.74) },
      { gt: p78, color: tokens.chart1 }
    ]
  };
}

export function MemberCategoryMatrixCard({
  memberCategoryMatrix,
  currency = "INR",
  className = ""
}) {
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 640
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const update = () => setIsMobileViewport(window.innerWidth < 640);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const columns = useMemo(
    () => memberCategoryMatrix?.columns || [],
    [memberCategoryMatrix]
  );
  const rows = useMemo(
    () => memberCategoryMatrix?.rows || [],
    [memberCategoryMatrix]
  );
  const cells = useMemo(
    () => memberCategoryMatrix?.cells || [],
    [memberCategoryMatrix]
  );
  const maxCellAmount = Math.max(1, memberCategoryMatrix?.maxCellAmount || 0);

  const needsMobileScroll = isMobileViewport && columns.length >= 4;
  const mobileInnerWidth = needsMobileScroll ? 96 + columns.length * 84 : undefined;
  const isNarrowDesktopMatrix = columns.length <= 3;

  const chartHeight = useMemo(
    () => Math.max(204, rows.length * 38 + 40),
    [rows.length]
  );

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const { darkThreshold, pieces } = buildMatrixIntensityPieces(
        maxCellAmount,
        tokens
      );

      return {
        animationDuration: 340,
        grid: {
          top: 28,
          right: 6,
          bottom: 4,
          left: 6,
          containLabel: true
        },
        tooltip: {
          position: "top",
          formatter: (params) => {
            const cell = params?.data?.meta;
            if (!cell) return "";
            const shareDescriptor = cell.isCurrentUser ? "of your share" : "of their share";

            return `
              <div style="min-width:172px;">
                <div style="font-weight:700;color:${tokens.tooltipText};margin-bottom:4px;">${escapeHtml(cell.memberDisplayName)} &middot; ${escapeHtml(cell.categoryName)}</div>
                <div style="display:flex;justify-content:space-between;gap:12px;">
                  <span style="opacity:0.8;">Consumed</span>
                  <span style="font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(money(cell.amountMinor, currency))}</span>
                </div>
                <div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px;">
                  <span style="opacity:0.8;">Category share</span>
                  <span style="font-weight:600;font-variant-numeric:tabular-nums;">${cell.pctOfMemberTotal}% ${shareDescriptor}</span>
                </div>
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
          data: columns.map((c) => c.label),
          splitArea: { show: false },
          splitLine: { show: false },
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11,
            fontWeight: 600,
            interval: 0,
            rotate: 0,
            margin: 8,
            width: needsMobileScroll ? 80 : 104,
            overflow: "truncate",
            ellipsis: "…"
          }
        },
        yAxis: {
          type: "category",
          inverse: true,
          data: rows.map((r) => r.displayName),
          splitArea: { show: false },
          splitLine: { show: false },
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11,
            fontWeight: 500,
            interval: 0,
            margin: 8,
            width: isMobileViewport ? 86 : 116,
            overflow: "truncate",
            ellipsis: "…"
          }
        },
        series: [
          {
            type: "heatmap",
            data: cells.map((cell) => {
              const isDarkTile = cell.amountDisplay > darkThreshold && cell.amountMinor > 0;
              const compactText =
                cell.amountMinor > 0
                  ? formatWholeCompactMoney(cell.amountMinor, currency)
                  : "—";

              return {
                value: [
                  cell.colIndex,
                  cell.rowIndex,
                  cell.amountDisplay,
                  cell.pctOfMemberTotal
                ],
                meta: cell,
                label: {
                  show: true,
                  position: "inside",
                  color: isDarkTile
                    ? tokens.tooltipText
                    : cell.amountMinor > 0
                    ? tokens.valueText
                    : tokens.axisText,
                  fontFamily: tokens.fontFamily,
                  fontSize: 11,
                  fontWeight: cell.amountMinor > 0 ? 600 : 500,
                  formatter: () => compactText
                }
              };
            }),
            itemStyle: {
              borderRadius: 6,
              borderColor: tokens.surface,
              borderWidth: 3
            },
            emphasis: {
              focus: "none",
              itemStyle: {
                borderColor: tokens.chart1,
                borderWidth: 1.5
              }
            }
          }
        ]
      };
    },
    [columns, rows, cells, maxCellAmount, currency, isMobileViewport, needsMobileScroll]
  );

  if (!memberCategoryMatrix?.show || cells.length === 0) {
    return null;
  }

  const intensityKey = (
    <div
      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-500 pt-0.5"
      aria-label="Consumption intensity legend from Less to More"
    >
      <span>Less</span>
      <span
        className="h-2.5 w-2.5 rounded-[3px] shrink-0"
        style={{ backgroundColor: "var(--chart-track)" }}
        aria-hidden="true"
      />
      <span
        className="h-2.5 w-2.5 rounded-[3px] shrink-0"
        style={{ backgroundColor: "var(--chart-1)", opacity: 0.28 }}
        aria-hidden="true"
      />
      <span
        className="h-2.5 w-2.5 rounded-[3px] shrink-0"
        style={{ backgroundColor: "var(--chart-1)", opacity: 0.58 }}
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
      title="Who Spent on What"
      subtitle="Personal share by category"
      rightSlot={intensityKey}
      className={className}
    >
      <div className={needsMobileScroll ? "overflow-x-auto pb-1 [scrollbar-width:thin]" : ""}>
        <div
          className={!needsMobileScroll && isNarrowDesktopMatrix ? "w-full max-w-[440px] mx-auto" : "w-full"}
          style={mobileInnerWidth ? { minWidth: `${mobileInnerWidth}px` } : undefined}
        >
          <EChart
            option={option}
            height={chartHeight}
            notMerge
            ariaLabel="Heatmap matrix showing each member's consumed share across spending categories"
          />
        </div>
      </div>
    </SummaryChartCard>
  );
}
