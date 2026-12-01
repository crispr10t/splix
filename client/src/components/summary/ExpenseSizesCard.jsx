import { useMemo } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { getCurrencySymbol, money } from "@/utils/format";

function getBracketLabels(currency) {
  const symbol = getCurrencySymbol(currency);
  const space = symbol.length > 1 ? " " : "";
  return {
    lt250: `<${symbol}${space}250`,
    "250to1k": `${symbol}${space}250–1k`,
    "1kto5k": `${symbol}${space}1k–5k`,
    "5kplus": `${symbol}${space}5k+`
  };
}

export function ExpenseSizesCard({ expenseSizes, splitStyle, currency = "INR" }) {
  const brackets = expenseSizes?.brackets || [];
  const labelMap = useMemo(() => getBracketLabels(currency), [currency]);

  const enrichedBrackets = useMemo(
    () =>
      brackets.map((b) => ({
        ...b,
        label: labelMap[b.id] || b.id
      })),
    [brackets, labelMap]
  );

  const showSplitFooter = Boolean(splitStyle?.hasMixedSplitModes && splitStyle.items?.length > 1);

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;

      return {
        animationDuration: 360,
        grid: {
          top: 22,
          right: 8,
          bottom: 6,
          left: 8,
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
            const item = enrichedBrackets[first?.dataIndex];
            if (!item) return "";
            const billLabel = item.count === 1 ? "bill" : "bills";

            return [
              `<div style="font-weight:600;margin-bottom:2px">${item.label}</div>`,
              `<div><span style="font-weight:600">${item.count} ${billLabel}</span> (${item.pctOfBills}% of bills)</div>`,
              `<div style="opacity:0.8">Total: ${money(item.totalMinor, currency)}</div>`
            ].join("");
          }
        },
        xAxis: {
          type: "category",
          data: enrichedBrackets.map((b) => b.label),
          axisLine: {
            lineStyle: { color: tokens.grid, width: 1 }
          },
          axisTick: { show: false },
          axisLabel: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: 11,
            rotate: 0,
            interval: 0,
            margin: 10
          }
        },
        yAxis: {
          type: "value",
          minInterval: 1,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { show: false },
          splitLine: {
            lineStyle: {
              color: tokens.grid,
              width: 1,
              type: "dashed"
            }
          }
        },
        series: [
          {
            name: "Bills",
            type: "bar",
            z: 3,
            barMaxWidth: 42,
            itemStyle: {
              color: tokens.chart1,
              borderRadius: [6, 6, 0, 0]
            },
            emphasis: {
              focus: "none",
              itemStyle: {
                color: tokens.chart1,
                opacity: 1
              }
            },
            label: {
              show: true,
              position: "top",
              distance: 6,
              color: tokens.axisText,
              fontFamily: tokens.fontFamily,
              fontSize: 11,
              fontWeight: 600,
              formatter: (p) => (p.value > 0 ? String(p.value) : "")
            },
            data: enrichedBrackets.map((b) => b.count)
          }
        ]
      };
    },
    [enrichedBrackets, currency]
  );

  return (
    <SummaryChartCard
      title="Expense Sizes"
      subtitle="Bills by amount bracket"
    >
      <div className="flex flex-col justify-between h-full">
        <EChart
          option={option}
          height={showSplitFooter ? 190 : 236}
          ariaLabel="Vertical bar chart showing number of bills across four amount brackets"
        />

        {showSplitFooter && (
          <div className="mt-3 pt-3 border-t border-ink-100">
            <p className="text-[11px] font-medium text-ink-400 mb-1.5">
              Split style
            </p>
            <div
              className="h-1.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-ink-100"
              role="img"
              aria-label={`Split methods: ${splitStyle.items
                .map((s) => `${s.count} ${s.label} (${s.percent}%)`)
                .join(", ")}`}
            >
              {splitStyle.items.map((item) => (
                <div
                  key={item.id}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-all"
                  style={{
                    width: `${(item.count / Math.max(1, splitStyle.total)) * 100}%`,
                    backgroundColor: item.colorVar
                  }}
                />
              ))}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-600">
              {splitStyle.items.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.colorVar }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-ink-900 tabular-nums">
                    {item.count}
                  </span>
                  <span>{item.label}</span>
                  <span className="text-ink-400 tabular-nums">({item.percent}%)</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </SummaryChartCard>
  );
}
