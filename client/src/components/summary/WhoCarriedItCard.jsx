import { useCallback, useMemo, useRef, useState } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { money } from "@/utils/format";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveSliceColor(colorIndex, tokens) {
  const palette = [
    tokens.chart1,
    tokens.chart2,
    tokens.chart3,
    tokens.chart4,
    tokens.chart5
  ];
  return colorIndex >= 0 ? palette[colorIndex % palette.length] : tokens.neutral;
}

export function WhoCarriedItCard({ whoCarriedIt, currency = "INR" }) {
  const [mode, setMode] = useState("amount");
  const [activeSliceId, setActiveSliceId] = useState(null);
  const chartInstanceRef = useRef(null);

  const {
    payersCount = 0,
    totalMembersCount = 0,
    totalBills = 0,
    totalSpendMinor = 0,
    amount = [],
    bills = []
  } = whoCarriedIt || {};

  const slices = mode === "amount" ? amount : bills;

  const handleChartReady = useCallback((instance) => {
    chartInstanceRef.current = instance;
  }, []);

  const handleHighlight = useCallback((idx, sliceId) => {
    setActiveSliceId(sliceId);
    const instance = chartInstanceRef.current;
    if (instance && !instance.isDisposed()) {
      instance.dispatchAction({ type: "downplay", seriesIndex: 0 });
      instance.dispatchAction({ type: "highlight", seriesIndex: 0, dataIndex: idx });
      instance.dispatchAction({ type: "showTip", seriesIndex: 0, dataIndex: idx });
    }
  }, []);

  const handleDownplay = useCallback(() => {
    setActiveSliceId(null);
    const instance = chartInstanceRef.current;
    if (instance && !instance.isDisposed()) {
      instance.dispatchAction({ type: "downplay", seriesIndex: 0 });
      instance.dispatchAction({ type: "hideTip" });
    }
  }, []);

  const switchMode = useCallback((nextMode) => {
    setMode(nextMode);
    setActiveSliceId(null);
    const instance = chartInstanceRef.current;
    if (instance && !instance.isDisposed()) {
      instance.dispatchAction({ type: "downplay", seriesIndex: 0 });
      instance.dispatchAction({ type: "hideTip" });
    }
  }, []);

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const isBills = mode === "bills";

      const billInsideLabelBase = isBills
        ? {
            show: true,
            color: tokens.tooltipText,
            fontFamily: tokens.fontFamily,
            fontSize: 12,
            fontWeight: 600,
            formatter: (param) =>
              param?.data?.percent >= 8 ? String(param.data.billsPaid ?? "") : ""
          }
        : { show: false };

      const billInsideLabel = isBills
        ? { ...billInsideLabelBase, position: "inside" }
        : { show: false };

      return {
        animationDuration: 400,
        animationDurationUpdate: 400,
        animationEasingUpdate: "cubicOut",
        tooltip: {
          trigger: "item",
          formatter: (param) => {
            const datum = param?.data;
            if (!datum) return "";
            const billLabel = datum.billsPaid === 1 ? "bill" : "bills";
            if (!isBills) {
              return [
                `<div style="font-weight:600;margin-bottom:2px">${escapeHtml(datum.displayName)}</div>`,
                `<div><span style="font-weight:600">${money(datum.paidMinor, currency)}</span> (${datum.percent}%)</div>`,
                `<div style="opacity:0.8">${datum.billsPaid} ${billLabel} paid</div>`
              ].join("");
            }
            return [
              `<div style="font-weight:600;margin-bottom:2px">${escapeHtml(datum.displayName)}</div>`,
              `<div><span style="font-weight:600">${datum.billsPaid} of ${totalBills} ${totalBills === 1 ? "bill" : "bills"}</span> (${datum.percent}%)</div>`,
              `<div style="opacity:0.8">${money(datum.paidMinor, currency)} paid</div>`
            ].join("");
          }
        },
        series: [
          {
            id: "who-carried-it-donut",
            type: "pie",
            roseType: false,
            radius: ["50%", "80%"],
            center: ["50%", "50%"],
            padAngle: 3,
            avoidLabelOverlap: false,
            label: billInsideLabel,
            labelLine: { show: false },
            itemStyle: {
              borderRadius: 6
            },
            emphasis: {
              focus: "none",
              scale: true,
              scaleSize: 4,
              label: billInsideLabelBase,
              itemStyle: {
                opacity: 1
              }
            },
            data: slices.map((slice) => {
              const sliceColor = resolveSliceColor(slice.colorIndex, tokens);
              return {
                id: slice.id,
                name: slice.displayName,
                displayName: slice.displayName,
                value: slice.value,
                paidMinor: slice.paidMinor,
                billsPaid: slice.billsPaid,
                percent: slice.percent,
                itemStyle: {
                  color: sliceColor
                },
                emphasis: {
                  itemStyle: {
                    color: sliceColor,
                    opacity: 1,
                    shadowBlur: 10,
                    shadowColor: "rgba(15, 32, 24, 0.16)"
                  }
                }
              };
            })
          }
        ]
      };
    },
    [slices, mode, totalBills, currency]
  );

  const subtitle =
    mode === "amount"
      ? `${payersCount} of ${totalMembersCount} ${
          totalMembersCount === 1 ? "member" : "members"
        } paid`
      : `${totalBills} ${totalBills === 1 ? "bill" : "bills"} across ${payersCount} ${
          payersCount === 1 ? "payer" : "payers"
        }`;

  const centerPrimary =
    mode === "amount" ? money(totalSpendMinor, currency) : String(totalBills);
  const centerSecondary = mode === "amount" ? "Total paid" : "Total bills";

  const rightSlot = (
    <div
      role="radiogroup"
      aria-label="Contribution metric"
      className="inline-flex items-center rounded-lg bg-ink-100/80 p-0.5 border border-ink-200/60"
    >
      {[
        { id: "amount", label: "Amount" },
        { id: "bills", label: "Bills" }
      ].map((tab) => {
        const isActive = mode === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => switchMode(tab.id)}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
              isActive
                ? "bg-white text-ink-950 shadow-2xs"
                : "text-ink-500 hover:text-ink-900"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <SummaryChartCard
      title="Who Carried It"
      subtitle={subtitle}
      rightSlot={rightSlot}
    >
      <div className="flex flex-col justify-between h-full">
        <div className="relative w-full">
          <EChart
            option={option}
            height={212}
            onChartReady={handleChartReady}
            ariaLabel={`Padded donut chart showing ${
              mode === "amount" ? "amount paid" : "bills paid"
            } by member`}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6"
          >
            <span className="text-base sm:text-lg font-bold text-ink-950 tabular-nums tracking-tight leading-tight">
              {centerPrimary}
            </span>
            <span className="mt-0.5 text-[11px] font-medium text-ink-400 leading-tight">
              {centerSecondary}
            </span>
          </div>
        </div>

        {slices.length > 0 && (
          <div
            className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs text-ink-600"
            onMouseLeave={handleDownplay}
          >
            {slices.map((slice, idx) => {
              const isHighlighted = activeSliceId === slice.id;
              return (
                <button
                  key={slice.id}
                  type="button"
                  onMouseEnter={() => handleHighlight(idx, slice.id)}
                  onFocus={() => handleHighlight(idx, slice.id)}
                  onBlur={handleDownplay}
                  onClick={() =>
                    isHighlighted ? handleDownplay() : handleHighlight(idx, slice.id)
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full px-1.5 py-0.5 transition-colors cursor-pointer ${
                    isHighlighted
                      ? "bg-ink-100/80 text-ink-950 font-semibold"
                      : "hover:text-ink-900"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: slice.colorVar }}
                    aria-hidden="true"
                  />
                  <span className="truncate max-w-[150px]">
                    {slice.name}
                    {slice.isCurrentUser && (
                      <span className="font-normal text-ink-400"> (You)</span>
                    )}
                  </span>
                  <span className="text-ink-400 tabular-nums font-medium">
                    {slice.percent}%
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </SummaryChartCard>
  );
}
