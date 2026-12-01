import { useEffect, useMemo, useState } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { withColorAlpha } from "@/lib/echartsTheme";
import { money } from "@/utils/format";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function SpendingDnaCard({ spendingDna, currency = "INR" }) {
  const { show = false, compareName = "You", axisMax = 100, axes = [] } =
    spendingDna || {};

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

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;

      return {
        animationDuration: 380,
        animationDurationUpdate: 380,
        tooltip: {
          trigger: "item",
          formatter: () => {
            const rows = axes
              .map(
                (a) =>
                  `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px">` +
                  `<span style="opacity:0.85">${escapeHtml(a.shortLabel)}</span>` +
                  `<span><span style="font-weight:600;color:${tokens.tooltipPositive}">${money(
                    a.personalMinor,
                    currency
                  )}</span> <span style="opacity:0.65">/ ${money(
                    a.groupAvgMinor,
                    currency
                  )}</span></span>` +
                  `</div>`
              )
              .join("");

            return [
              `<div style="font-weight:600;margin-bottom:4px">${escapeHtml(
                compareName
              )} vs. Group Avg</div>`,
              rows
            ].join("");
          }
        },
        radar: {
          shape: "circle",
          center: ["50%", "52%"],
          radius: isCompact ? "47%" : "60%",
          splitNumber: 4,
          axisName: {
            color: tokens.axisText,
            fontFamily: tokens.fontFamily,
            fontSize: isCompact ? 10 : 11,
            fontWeight: 500
          },
          axisNameGap: isCompact ? 8 : 10,
          splitLine: {
            lineStyle: {
              color: tokens.grid,
              width: 1
            }
          },
          splitArea: { show: false },
          axisLine: {
            lineStyle: {
              color: tokens.grid,
              width: 1
            }
          },
          indicator: axes.map((a) => ({
            name: a.shortLabel,
            max: axisMax
          }))
        },
        series: [
          {
            id: "spending-dna-radar",
            type: "radar",
            emphasis: {
              focus: "none"
            },
            data: [
              {
                name: "Group Avg",
                value: axes.map((a) => a.groupAvg),
                symbol: "circle",
                symbolSize: 3,
                lineStyle: {
                  color: tokens.neutral,
                  width: 1.75,
                  type: "dashed"
                },
                itemStyle: {
                  color: tokens.neutral
                },
                areaStyle: {
                  color: withColorAlpha(tokens.neutral, 0.12)
                }
              },
              {
                name: compareName,
                value: axes.map((a) => a.yourShare),
                symbol: "circle",
                symbolSize: 5,
                lineStyle: {
                  color: tokens.chart1,
                  width: 2.25
                },
                itemStyle: {
                  color: tokens.chart1
                },
                areaStyle: {
                  color: withColorAlpha(tokens.chart1, 0.22)
                }
              }
            ]
          }
        ]
      };
    },
    [axes, axisMax, compareName, currency, isCompact]
  );

  if (!show || axes.length < 3) return null;

  const rightSlot = (
    <div className="flex items-center gap-3 text-[11px] font-medium text-ink-500 pt-0.5">
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: "var(--chart-1)" }}
          aria-hidden="true"
        />
        <span>{compareName}</span>
      </span>
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: "var(--chart-neutral)" }}
          aria-hidden="true"
        />
        <span>Group Avg</span>
      </span>
    </div>
  );

  return (
    <SummaryChartCard
      title="Your Spend vs. Avg"
      subtitle="Personal share by category"
      rightSlot={rightSlot}
    >
      <EChart
        option={option}
        height={244}
        ariaLabel="Radar chart comparing your category spending share against the group average"
      />
    </SummaryChartCard>
  );
}
