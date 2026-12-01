import { useMemo } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { getSliceColorByIndex } from "@/lib/echartsTheme";
import { getCurrencySymbol, money } from "@/utils/format";

function formatCompactCurrency(amount, symbol) {
  const num = Number(amount || 0);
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

export function TopExpensesCard({ topExpenses, currency = "INR" }) {
  const items = topExpenses?.items || [];
  const totalBills = topExpenses?.totalBills || items.length;
  const symbol = useMemo(() => getCurrencySymbol(currency), [currency]);

  const chartHeight = useMemo(
    () => Math.max(120, items.length * 44 + 14),
    [items.length]
  );

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const maxVal = items.reduce((m, item) => Math.max(m, item.amount), 0);

      return {
        animationDuration: 360,
        grid: {
          top: 4,
          right: 54,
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
            const item = items[first?.dataIndex];
            if (!item) return "";
            const dotColor = getSliceColorByIndex(item.categoryColorIndex, tokens);
            const payerSuffix = item.isCurrentUserPayer ? " (You)" : "";

            return [
              `<div style="font-weight:600;margin-bottom:3px;max-width:220px;white-space:normal">${escapeHtml(item.title)}</div>`,
              `<div><span style="font-weight:600">${money(item.amountMinor, currency)}</span> · ${item.pctOfTotal}% of trip</div>`,
              `<div style="display:flex;align-items:center;gap:6px;margin-top:3px"><span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:${dotColor}"></span><span>${escapeHtml(item.categoryFullLabel)}</span></div>`,
              `<div style="opacity:0.8">Paid by ${escapeHtml(item.payerName)}${payerSuffix}${
                item.dateLabel ? ` · ${escapeHtml(item.dateLabel)}` : ""
              }</div>`
            ].join("");
          }
        },
        xAxis: {
          type: "value",
          show: false,
          min: 0,
          max: maxVal > 0 ? maxVal : 100
        },
        yAxis: {
          type: "category",
          inverse: true,
          data: items.map((item) => item.title),
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11,
            margin: 10,
            width: 112,
            overflow: "truncate",
            ellipsis: "…"
          }
        },
        series: [
          {
            name: "Amount",
            type: "bar",
            z: 3,
            barWidth: 14,
            showBackground: true,
            backgroundStyle: {
              color: tokens.track,
              borderRadius: [0, 5, 5, 0]
            },
            label: {
              show: true,
              position: "right",
              distance: 8,
              color: tokens.axisText,
              fontFamily: tokens.fontFamily,
              fontSize: 11,
              fontWeight: 600,
              formatter: (p) => formatCompactCurrency(p.value, symbol)
            },
            data: items.map((item) => {
              const barColor = getSliceColorByIndex(item.categoryColorIndex, tokens);
              return {
                value: item.amount,
                itemStyle: {
                  color: barColor,
                  borderRadius: [0, 5, 5, 0]
                },
                emphasis: {
                  focus: "none",
                  itemStyle: {
                    color: barColor,
                    opacity: 1
                  }
                }
              };
            })
          }
        ]
      };
    },
    [items, currency, symbol]
  );

  const subtitle =
    totalBills > items.length
      ? `Top ${items.length} of ${totalBills} bills`
      : "Largest single expenses";

  return (
    <SummaryChartCard
      title="Top Expenses"
      subtitle={subtitle}
    >
      <div className="flex flex-col justify-center h-full">
        <EChart
          option={option}
          height={chartHeight}
          ariaLabel="Horizontal bar chart of the largest single expenses colored by category"
        />
      </div>
    </SummaryChartCard>
  );
}
