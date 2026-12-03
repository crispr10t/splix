import { useEffect, useMemo, useState } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { getPersonColorByIndex } from "@/lib/echartsTheme";
import { money } from "@/utils/format";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function DebtWebCard({ debtWeb, currency = "INR", className = "" }) {
  const [mode, setMode] = useState("raw");
  const [isCompactViewport, setIsCompactViewport] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 540
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const update = () => setIsCompactViewport(window.innerWidth < 540);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const nodes = useMemo(() => debtWeb?.nodes || [], [debtWeb]);
  const rawLinks = useMemo(() => debtWeb?.raw || [], [debtWeb]);
  const simplifiedLinks = useMemo(() => debtWeb?.simplified || [], [debtWeb]);

  const activeLinks = mode === "raw" ? rawLinks : simplifiedLinks;
  const rawCount = debtWeb?.rawCount ?? rawLinks.length;
  const simplifiedCount = debtWeb?.simplifiedCount ?? simplifiedLinks.length;

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const inTotalMap = new Map();
      const outTotalMap = new Map();
      for (const link of activeLinks) {
        outTotalMap.set(link.source, (outTotalMap.get(link.source) || 0) + link.amountMinor);
        inTotalMap.set(link.target, (inTotalMap.get(link.target) || 0) + link.amountMinor);
      }

      const activeNodeNames = new Set();
      for (const link of activeLinks) {
        activeNodeNames.add(link.source);
        activeNodeNames.add(link.target);
      }

      const chartNodes =
        mode === "simplified" && activeNodeNames.size > 0
          ? nodes.filter((n) => activeNodeNames.has(n.displayName))
          : nodes;

      const nodeMetaByName = new Map(chartNodes.map((n) => [n.displayName, n]));

      return {
        animationDuration: 360,
        tooltip: {
          trigger: "item",
          formatter: (params) => {
            if (params?.dataType === "edge") {
              const edge = params.data;
              return `
                <div style="min-width:176px;">
                  <div style="font-weight:700;color:${tokens.tooltipText};margin-bottom:4px;">${escapeHtml(edge.fromDisplayName)} &rarr; ${escapeHtml(edge.toDisplayName)}</div>
                  <div style="display:flex;justify-content:space-between;gap:12px;">
                    <span style="opacity:0.8;">${mode === "raw" ? "Direct debt" : "Transfer"}</span>
                    <span style="font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(money(edge.amountMinor, currency))}</span>
                  </div>
                </div>
              `;
            }

            const node = nodeMetaByName.get(params?.name);
            if (!node) return "";
            const inMinor = inTotalMap.get(node.displayName) || 0;
            const outMinor = outTotalMap.get(node.displayName) || 0;
            return `
              <div style="min-width:168px;">
                <div style="font-weight:700;color:${tokens.tooltipText};margin-bottom:4px;">${escapeHtml(node.displayName)}</div>
                ${
                  inMinor > 0
                    ? `<div style="display:flex;justify-content:space-between;gap:12px;">
                        <span style="opacity:0.8;">Incoming</span>
                        <span style="font-weight:600;color:${tokens.tooltipPositive};font-variant-numeric:tabular-nums;">${escapeHtml(money(inMinor, currency))}</span>
                      </div>`
                    : ""
                }
                ${
                  outMinor > 0
                    ? `<div style="display:flex;justify-content:space-between;gap:12px;margin-top:2px;">
                        <span style="opacity:0.8;">Outgoing</span>
                        <span style="font-weight:600;color:${tokens.tooltipNegative};font-variant-numeric:tabular-nums;">${escapeHtml(money(outMinor, currency))}</span>
                      </div>`
                    : ""
                }
              </div>
            `;
          }
        },
        series: [
          {
            type: "chord",
            clockwise: false,
            radius: isCompactViewport ? ["43%", "51%"] : ["50%", "58%"],
            center: ["50%", "52%"],
            padAngle: 2,
            minAngle: 8,
            itemStyle: {
              borderRadius: 4,
              borderColor: tokens.surface,
              borderWidth: 2
            },
            label: {
              show: true,
              position: "outside",
              distance: isCompactViewport ? 5 : 7,
              fontFamily: tokens.fontFamily,
              fontSize: isCompactViewport ? 10.5 : 11,
              color: tokens.axisText
            },
            labelLayout: {
              hideOverlap: true
            },
            lineStyle: {
              color: "source",
              opacity: 0.44
            },
            emphasis: {
              focus: "adjacency",
              lineStyle: {
                opacity: 0.78
              }
            },
            data: chartNodes.map((node) => ({
              name: node.displayName,
              itemStyle: {
                color: getPersonColorByIndex(node.colorIndex, tokens)
              },
              label: {
                color: node.isCurrentUser ? tokens.valueText : tokens.axisText,
                fontWeight: node.isCurrentUser ? 700 : 500
              }
            })),
            links: activeLinks.map((link) => ({
              source: link.source,
              target: link.target,
              value: link.value,
              amountMinor: link.amountMinor,
              fromDisplayName: link.fromDisplayName,
              toDisplayName: link.toDisplayName
            }))
          }
        ]
      };
    },
    [mode, nodes, activeLinks, currency, isCompactViewport]
  );

  if (!debtWeb?.show || rawLinks.length === 0) {
    return null;
  }

  const subtitle =
    mode === "raw"
      ? `${rawCount} ${rawCount === 1 ? "raw debt" : "raw debts"} before simplifying`
      : `${simplifiedCount} ${simplifiedCount === 1 ? "simplified transfer" : "simplified transfers"}`;

  return (
    <SummaryChartCard
      title="Debt Web"
      subtitle={subtitle}
      className={className}
      rightSlot={
        <div
          className="inline-flex rounded-full bg-ink-100/90 p-0.5 border border-ink-200/70"
          role="group"
          aria-label="Debt Web mode"
        >
          {[
            { id: "raw", label: "Raw" },
            { id: "simplified", label: "Simplified" }
          ].map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(opt.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-white text-ink-900 shadow-xs"
                    : "text-ink-500 hover:text-ink-800"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      }
    >
      {activeLinks.length === 0 ? (
        <div className="h-[248px] flex items-center justify-center text-xs font-medium text-ink-500">
          All debts settled — 0 pending simplified transfers
        </div>
      ) : (
        <EChart
          option={option}
          height={248}
          notMerge
          ariaLabel="Chord diagram comparing raw pairwise debts against simplified transfers"
        />
      )}
    </SummaryChartCard>
  );
}
