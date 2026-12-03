import { useCallback, useEffect, useMemo, useState } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { getSliceColorByIndex, withColorAlpha } from "@/lib/echartsTheme";
import { compactMoney, money } from "@/utils/format";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function CategoryBreakdownCard({
  categoryTreemap,
  currency = "INR",
  className = ""
}) {
  const [drilledCategoryId, setDrilledCategoryId] = useState(null);
  const [isCompactViewport, setIsCompactViewport] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 540
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const update = () => setIsCompactViewport(window.innerWidth < 540);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const categories = categoryTreemap?.categories || [];

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === drilledCategoryId && !c.isSingleBill) || null,
    [categories, drilledCategoryId]
  );

  const handleTileClick = useCallback(
    (params) => {
      if (activeCategory) return;
      const d = params?.data;
      if (d?.categoryId && !d.isSingleBill && d.billCount > 1) {
        setDrilledCategoryId(d.categoryId);
      }
    },
    [activeCategory]
  );

  const chartEvents = useMemo(
    () => ({ click: handleTileClick }),
    [handleTileClick]
  );

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const isDrilled = Boolean(activeCategory);

      const nodes = isDrilled
        ? activeCategory.children.map((bill, idx, arr) => {
            const baseColor = getSliceColorByIndex(bill.colorIndex, tokens);
            const t = arr.length > 1 ? idx / (arr.length - 1) : 0;
            const tileColor = withColorAlpha(baseColor, Number((1 - t * 0.24).toFixed(2)));
            const isSmallBillTile = bill.pctOfCategory < 11;
            const compactAmt = compactMoney(bill.amountMinor, currency);

            return {
              id: bill.id,
              name: bill.title,
              title: bill.title,
              value: bill.value,
              amountMinor: bill.amountMinor,
              payerName: bill.payerName,
              isCurrentUserPayer: bill.isCurrentUserPayer,
              dateLabel: bill.dateLabel,
              pctOfCategory: bill.pctOfCategory,
              isLeaf: true,
              isAggregate: bill.isAggregate,
              cursor: "default",
              label: isSmallBillTile
                ? {
                    show: true,
                    position: "inside",
                    padding: [2, 4],
                    color: tokens.tooltipText,
                    fontFamily: tokens.fontFamily,
                    fontSize: 11,
                    fontWeight: 600,
                    overflow: "truncate",
                    formatter: () => compactAmt
                  }
                : {
                    show: true,
                    position: "insideTopLeft",
                    padding: [6, 8],
                    overflow: "truncate",
                    ellipsis: "…",
                    formatter: () => `{name|${bill.title}}\n{meta|${compactAmt}}`,
                    rich: {
                      name: {
                        fontSize: 12,
                        fontWeight: 600,
                        color: tokens.tooltipText,
                        lineHeight: 16,
                        fontFamily: tokens.fontFamily
                      },
                      meta: {
                        fontSize: 11,
                        fontWeight: 500,
                        color: tokens.tooltipText,
                        lineHeight: 15,
                        fontFamily: tokens.fontFamily
                      }
                    }
                  },
              itemStyle: {
                color: tileColor,
                borderRadius: 6
              },
              emphasis: {
                focus: "none",
                itemStyle: {
                  color: tileColor,
                  opacity: 0.92,
                  borderColor: tokens.surface
                }
              }
            };
          })
        : categories.map((cat) => {
            const tileColor = getSliceColorByIndex(cat.colorIndex, tokens);
            const isDrillable = !cat.isSingleBill && cat.billCount > 1;
            const compactAmt = compactMoney(cat.amountMinor, currency);

            const showFullMetaLine = isCompactViewport ? cat.pct >= 30 : cat.pct >= 18;
            const tileLabel = showFullMetaLine
              ? {
                  show: true,
                  position: "insideTopLeft",
                  padding: isCompactViewport ? [4, 5] : [5, 6],
                  overflow: "truncate",
                  ellipsis: "…",
                  formatter: () => `{name|${cat.name}}\n{meta|${compactAmt} · ${cat.pct}%}`,
                  rich: {
                    name: {
                      fontSize: isCompactViewport ? 11.5 : 12,
                      fontWeight: 600,
                      color: tokens.tooltipText,
                      lineHeight: 16,
                      fontFamily: tokens.fontFamily
                    },
                    meta: {
                      fontSize: 11,
                      fontWeight: 500,
                      color: tokens.tooltipText,
                      lineHeight: 15,
                      fontFamily: tokens.fontFamily
                    }
                  }
                }
              : cat.pct >= 10
              ? {
                  show: true,
                  position: "insideTopLeft",
                  padding: isCompactViewport ? [4, 5] : [5, 6],
                  overflow: "truncate",
                  ellipsis: "…",
                  formatter: () =>
                    isCompactViewport
                      ? `{name|${cat.name}}\n{meta|${compactAmt}}`
                      : `{name|${cat.name}}\n{meta|${compactAmt} · ${cat.pct}%}`,
                  rich: {
                    name: {
                      fontSize: isCompactViewport ? 10.5 : 11,
                      fontWeight: 600,
                      color: tokens.tooltipText,
                      lineHeight: 14,
                      fontFamily: tokens.fontFamily
                    },
                    meta: {
                      fontSize: isCompactViewport ? 10 : 10.5,
                      fontWeight: 500,
                      color: tokens.tooltipText,
                      lineHeight: 14,
                      fontFamily: tokens.fontFamily
                    }
                  }
                }
              : !isCompactViewport && cat.pct >= 6
              ? {
                  show: true,
                  position: "insideTopLeft",
                  padding: [4, 6],
                  overflow: "truncate",
                  ellipsis: "…",
                  formatter: () => `{name|${cat.name}} {meta|· ${cat.pct}%}`,
                  rich: {
                    name: {
                      fontSize: 11,
                      fontWeight: 600,
                      color: tokens.tooltipText,
                      lineHeight: 14,
                      fontFamily: tokens.fontFamily
                    },
                    meta: {
                      fontSize: 10.5,
                      fontWeight: 500,
                      color: tokens.tooltipText,
                      lineHeight: 14,
                      fontFamily: tokens.fontFamily
                    }
                  }
                }
              : {
                  show: true,
                  position: "insideTopLeft",
                  padding: [4, 2],
                  color: tokens.tooltipText,
                  fontFamily: tokens.fontFamily,
                  fontSize: 9.5,
                  fontWeight: 600,
                  formatter: () => `${cat.pct}%`
                };

            return {
              id: cat.id,
              categoryId: cat.id,
              name: cat.name,
              value: cat.value,
              amountMinor: cat.amountMinor,
              pct: cat.pct,
              billCount: cat.billCount,
              isSingleBill: cat.isSingleBill,
              singleExpense: cat.singleExpense,
              isLeaf: false,
              cursor: isDrillable ? "pointer" : "default",
              label: tileLabel,
              itemStyle: {
                color: tileColor,
                borderRadius: 6
              },
              emphasis: {
                focus: "none",
                itemStyle: {
                  color: tileColor,
                  opacity: 0.9,
                  borderColor: tokens.surface
                }
              }
            };
          });

      return {
        animationDuration: 350,
        animationDurationUpdate: 350,
        tooltip: {
          trigger: "item",
          formatter: (param) => {
            const d = param?.data;
            if (!d) return "";
            if (d.isLeaf) {
              const payerSuffix = d.isCurrentUserPayer ? " (You)" : "";
              const metaLine = d.isAggregate
                ? "Remaining smaller bills"
                : `Paid by ${escapeHtml(d.payerName)}${payerSuffix}${
                    d.dateLabel ? ` · ${escapeHtml(d.dateLabel)}` : ""
                  }`;
              return [
                `<div style="font-weight:600;margin-bottom:2px;max-width:220px;white-space:normal">${escapeHtml(d.title)}</div>`,
                `<div><span style="font-weight:600">${money(d.amountMinor, currency)}</span> (${d.pctOfCategory}% of category)</div>`,
                `<div style="opacity:0.8">${metaLine}</div>`
              ].join("");
            }

            const billLabel = d.billCount === 1 ? "bill" : "bills";
            if (d.isSingleBill && d.singleExpense) {
              const payerSuffix = d.singleExpense.isCurrentUserPayer ? " (You)" : "";
              return [
                `<div style="font-weight:600;margin-bottom:2px">${escapeHtml(d.name)}</div>`,
                `<div><span style="font-weight:600">${money(d.amountMinor, currency)}</span> (${d.pct}%) · 1 bill</div>`,
                `<div style="opacity:0.85;max-width:220px;white-space:normal">${escapeHtml(
                  d.singleExpense.title
                )} · ${escapeHtml(d.singleExpense.payerName)}${payerSuffix}${
                  d.singleExpense.dateLabel ? ` · ${escapeHtml(d.singleExpense.dateLabel)}` : ""
                }</div>`
              ].join("");
            }

            return [
              `<div style="font-weight:600;margin-bottom:2px">${escapeHtml(d.name)}</div>`,
              `<div><span style="font-weight:600">${money(d.amountMinor, currency)}</span> (${d.pct}%) · ${d.billCount} ${billLabel}</div>`,
              `<div style="opacity:0.75">Click to view bills</div>`
            ].join("");
          }
        },
        series: [
          {
            id: "category-breakdown-treemap",
            type: "treemap",
            left: 6,
            right: 6,
            top: 4,
            bottom: 4,
            roam: false,
            nodeClick: false,
            visibleMin: 280,
            breadcrumb: { show: false },
            upperLabel: { show: false },
            visualDimension: undefined,
            itemStyle: {
              borderRadius: 6,
              gapWidth: 4,
              borderColor: tokens.surface,
              borderWidth: 0
            },
            data: nodes
          }
        ]
      };
    },
    [categories, activeCategory, currency, isCompactViewport]
  );

  const subtitle = activeCategory
    ? `${activeCategory.name} · ${activeCategory.billCount} ${
        activeCategory.billCount === 1 ? "bill" : "bills"
      }`
    : `${categories.length} ${
        categories.length === 1 ? "category" : "categories"
      } · Spend by category`;

  const rightSlot = activeCategory ? (
    <button
      type="button"
      onClick={() => setDrilledCategoryId(null)}
      className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-ink-50/80 px-2.5 py-1 text-[11px] font-semibold text-ink-700 hover:bg-ink-100 hover:text-ink-950 transition-colors cursor-pointer whitespace-nowrap"
    >
      ← All categories
    </button>
  ) : null;

  return (
    <SummaryChartCard
      title="Category Breakdown"
      subtitle={subtitle}
      rightSlot={rightSlot}
      className={className}
    >
      <EChart
        option={option}
        height={248}
        notMerge
        onEvents={chartEvents}
        ariaLabel="Treemap of group spending by category with bill drill-down"
      />
    </SummaryChartCard>
  );
}
