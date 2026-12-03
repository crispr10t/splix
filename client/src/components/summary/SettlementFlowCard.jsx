import { useEffect, useMemo, useState } from "react";
import { EChart } from "@/components/summary/EChart";
import { SummaryChartCard } from "@/components/summary/SummaryChartCard";
import { getPersonColorByIndex } from "@/lib/echartsTheme";
import { formatWholeCompactMoney } from "@/lib/summaryStats";
import { money } from "@/utils/format";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function SettlementFlowCard({
  settlementFlow,
  currency = "INR",
  className = ""
}) {
  const [isCompactViewport, setIsCompactViewport] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 540
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const update = () => setIsCompactViewport(window.innerWidth < 540);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const nodes = useMemo(() => settlementFlow?.nodes || [], [settlementFlow]);
  const links = useMemo(() => settlementFlow?.links || [], [settlementFlow]);
  const transferCount = settlementFlow?.transferCount || 0;
  const totalTransferMinor = settlementFlow?.totalTransferMinor || 0;

  const chartHeight = useMemo(() => {
    const debtorCount = nodes.filter((n) => n.side === "debtor").length;
    const creditorCount = nodes.filter((n) => n.side === "creditor").length;
    const maxSide = Math.max(debtorCount, creditorCount, 2);
    return Math.max(224, Math.min(340, maxSide * 56 + 32));
  }, [nodes]);

  const option = useMemo(
    () => (theme) => {
      const { tokens } = theme;
      const nodeMetaByName = new Map(nodes.map((n) => [n.nodeName, n]));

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
                    <span style="opacity:0.8;">Transfer</span>
                    <span style="font-weight:700;font-variant-numeric:tabular-nums;color:${tokens.tooltipPositive};">${escapeHtml(money(edge.amountMinor, currency))}</span>
                  </div>
                </div>
              `;
            }

            const node = nodeMetaByName.get(params?.name);
            if (!node) return "";
            const isCreditor = node.side === "creditor";
            const roleLabel = isCreditor ? "Receives" : "Pays";
            const roleColor = isCreditor ? tokens.tooltipPositive : tokens.tooltipNegative;

            return `
              <div style="min-width:164px;">
                <div style="font-weight:700;color:${tokens.tooltipText};margin-bottom:4px;">${escapeHtml(node.displayName)}</div>
                <div style="display:flex;justify-content:space-between;gap:12px;">
                  <span style="opacity:0.8;">${roleLabel}</span>
                  <span style="font-weight:700;font-variant-numeric:tabular-nums;color:${roleColor};">${escapeHtml(money(node.totalMinor, currency))}</span>
                </div>
              </div>
            `;
          }
        },
        series: [
          {
            type: "sankey",
            left: isCompactViewport ? 6 : 10,
            right: isCompactViewport ? 6 : 10,
            top: 12,
            bottom: 12,
            nodeWidth: isCompactViewport ? 12 : 14,
            nodeGap: 16,
            nodeAlign: "justify",
            draggable: false,
            layoutIterations: 32,
            data: nodes.map((node) => {
              const nodeColor = getPersonColorByIndex(node.colorIndex, tokens);
              const compactTotal = formatWholeCompactMoney(node.totalMinor, currency);
              return {
                name: node.nodeName,
                depth: node.side === "debtor" ? 0 : 1,
                itemStyle: {
                  color: nodeColor,
                  borderWidth: 0,
                  borderRadius: 4
                },
                label: {
                  show: true,
                  position: node.side === "debtor" ? "right" : "left",
                  distance: isCompactViewport ? 6 : 8,
                  color: node.isCurrentUser ? tokens.valueText : tokens.axisText,
                  fontFamily: tokens.fontFamily,
                  fontSize: isCompactViewport ? 10 : 11.5,
                  fontWeight: node.isCurrentUser ? 700 : 500,
                  formatter: () => `${node.displayName} · ${compactTotal}`
                }
              };
            }),
            edgeLabel: {
              show: true,
              position: "inside",
              color: tokens.valueText,
              fontFamily: tokens.fontFamily,
              fontSize: isCompactViewport ? 9.5 : 10.5,
              fontWeight: 600,
              textBorderColor: tokens.surface,
              textBorderWidth: 2,
              formatter: (params) => {
                const edge = params?.data;
                if (!edge || !edge.showRibbonAmount) return "";
                return formatWholeCompactMoney(edge.amountMinor, currency);
              }
            },
            links: links.map((link) => {
              const share =
                totalTransferMinor > 0 ? link.amountMinor / totalTransferMinor : 0;
              return {
                source: link.source,
                target: link.target,
                value: link.value,
                amountMinor: link.amountMinor,
                fromDisplayName: link.fromDisplayName,
                toDisplayName: link.toDisplayName,
                showRibbonAmount: share >= 0.08
              };
            }),
            lineStyle: {
              color: "gradient",
              curveness: 0.5,
              opacity: 0.34
            },
            emphasis: {
              focus: "adjacency",
              lineStyle: {
                opacity: 0.62
              }
            }
          }
        ]
      };
    },
    [nodes, links, totalTransferMinor, currency, isCompactViewport]
  );

  if (!settlementFlow?.show || transferCount < 3 || links.length < 3) {
    return null;
  }

  return (
    <SummaryChartCard
      title="Settlement Flow"
      subtitle="Who pays whom to settle up"
      className={className}
      rightSlot={
        <span className="inline-block pt-0.5 text-[11px] font-medium text-ink-500 tabular-nums whitespace-nowrap">
          {transferCount} pending transfers
        </span>
      }
    >
      <EChart
        option={option}
        height={chartHeight}
        notMerge
        ariaLabel="Sankey flow diagram showing who pays whom to settle pending balances"
      />
    </SummaryChartCard>
  );
}
