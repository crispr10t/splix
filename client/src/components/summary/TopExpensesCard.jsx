import { useEffect, useMemo, useState } from "react";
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

  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 440px)").matches : false
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 440px)");
    const onChange = (event) => setIsCompact(event.matches);
    setIsCompact(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const chartHeight = useMemo(
    () => Math.max(126, items.length * 48 + 14),
    [items.length]
  );

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const maxVal = items.reduce((m, item) => Math.max(m, item.amount), 0) || 100;

      return {
        animationDuration: 360,
        grid: {
          top: 22,
          right: 6,
          bottom: 4,
          left: 6,
          containLabel: false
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
          max: maxVal
        },
        yAxis: {
          type: "category",
          inverse: true,
          show: false,
          data: items.map((item) => item.title)
        },
        series: [
          {
            name: "AmountLabel",
            type: "bar",
            barWidth: 10,
            barGap: "-100%",
            silent: true,
            tooltip: { show: false },
            z: 1,
            itemStyle: { color: "transparent" },
            label: {
              show: true,
              position: ["100%", -6],
              align: "right",
              verticalAlign: "bottom",
              color: tokens.valueText,
              fontFamily: tokens.fontFamily,
              fontSize: 11.5,
              fontWeight: 600,
              textBorderWidth: 0,
              formatter: (p) => p?.data?.amountLabel || ""
            },
            data: items.map((item) => ({
              value: maxVal,
              amountLabel: formatCompactCurrency(item.amount, symbol)
            }))
          },
          {
            name: "Amount",
            type: "bar",
            barWidth: 10,
            barGap: "-100%",
            z: 3,
            showBackground: true,
            backgroundStyle: {
              color: tokens.track,
              borderRadius: [0, 5, 5, 0]
            },
            label: {
              show: true,
              position: [0, -6],
              align: "left",
              verticalAlign: "bottom",
              color: tokens.axisText,
              fontFamily: tokens.fontFamily,
              fontSize: 12,
              fontWeight: 500,
              width: isCompact ? 205 : 350,
              overflow: "truncate",
              ellipsis: "…",
              textBorderWidth: 0,
              formatter: "{b}"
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
    [items, currency, symbol, isCompact]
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
