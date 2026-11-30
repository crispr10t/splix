import { useMemo, useState } from "react";
import NumberFlow from "@number-flow/react";
import { ResponsiveContainer, Sankey } from "recharts";
import { getMoneyFlowProps } from "@/utils/format";

function canUseFinePointerHover() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function truncateText(text = "", maxLen = 13) {
  const s = String(text || "").trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, maxLen - 1)}…`;
}

export function FundingFlowCard({ fundingFlow, currency, className = "" }) {
  const [pinnedSelection, setPinnedSelection] = useState(null); // { type: 'link' | 'node', key }
  const [hoveredSelection, setHoveredSelection] = useState(null);

  const activeSelection = pinnedSelection || hoveredSelection;

  const inspectedSummary = useMemo(() => {
    if (!fundingFlow?.show) return null;
    if (activeSelection?.type === "link") {
      const link = fundingFlow.links.find(
        (l) => `${l.sourceKey}->${l.targetKey}` === activeSelection.key
      );
      if (link) {
        return {
          title: `${link.sourceName} → ${link.targetName}`,
          amountMinor: link.amountMinor
        };
      }
    }
    if (activeSelection?.type === "node") {
      const node = fundingFlow.nodes.find((n) => n.key === activeSelection.key);
      if (node) {
        return {
          title:
            node.kind === "payer"
              ? `${node.name} → All categories`
              : `All payers → ${node.fullLabel || node.name}`,
          amountMinor: node.amountMinor
        };
      }
    }
    const top = fundingFlow.topFlow;
    return top
      ? {
          title: `${top.sourceName} → ${top.targetName}`,
          amountMinor: top.amountMinor,
          isDefault: true
        }
      : null;
  }, [fundingFlow, activeSelection]);

  if (!fundingFlow?.show || !fundingFlow.links.length) {
    return null;
  }

  const flowProps = getMoneyFlowProps(inspectedSummary?.amountMinor || 0, currency);

  function toggleSelection(sel) {
    setPinnedSelection((curr) =>
      curr && curr.type === sel.type && curr.key === sel.key ? null : sel
    );
  }

  function renderNode(props) {
    const { x, y, width, height, payload } = props;
    if (!payload || height <= 0) return null;

    const isPayer = payload.kind === "payer";
    const isDimmed = Boolean(
      activeSelection &&
        ((activeSelection.type === "node" && activeSelection.key !== payload.key) ||
          (activeSelection.type === "link" &&
            !fundingFlow.links.some(
              (l) =>
                `${l.sourceKey}->${l.targetKey}` === activeSelection.key &&
                (l.sourceKey === payload.key || l.targetKey === payload.key)
            )))
    );

    const labelX = isPayer ? x + width + 6 : x - 6;
    const textAnchor = isPayer ? "start" : "end";
    const displayLabel = truncateText(payload.name, 13);

    return (
      <g
        style={{ cursor: "pointer" }}
        onClick={() => toggleSelection({ type: "node", key: payload.key })}
        onMouseEnter={() => {
          if (canUseFinePointerHover()) {
            setHoveredSelection({ type: "node", key: payload.key });
          }
        }}
        onMouseLeave={() => {
          if (canUseFinePointerHover()) setHoveredSelection(null);
        }}
      >
        <rect
          x={x}
          y={y}
          width={width}
          height={Math.max(4, height)}
          rx={3}
          ry={3}
          fill={payload.colorVar || "var(--chart-1)"}
          fillOpacity={isDimmed ? 0.35 : 0.95}
          style={{ transition: "fill-opacity 180ms ease" }}
        />
        {height >= 12 && (
          <text
            x={labelX}
            y={y + height / 2}
            dy={4}
            textAnchor={textAnchor}
            fill="var(--color-ink)"
            fillOpacity={isDimmed ? 0.45 : 0.9}
            fontSize={11}
            fontWeight={600}
            style={{ pointerEvents: "none" }}
          >
            {displayLabel}
          </text>
        )}
      </g>
    );
  }

  function renderLink(props) {
    const {
      sourceX,
      targetX,
      sourceY,
      targetY,
      sourceControlX,
      targetControlX,
      linkWidth,
      payload
    } = props;

    const linkKey = payload ? `${payload.sourceKey}->${payload.targetKey}` : "";
    const isSelected = Boolean(
      activeSelection &&
        ((activeSelection.type === "link" && activeSelection.key === linkKey) ||
          (activeSelection.type === "node" &&
            (payload?.sourceKey === activeSelection.key ||
              payload?.targetKey === activeSelection.key)))
    );
    const hasSelection = Boolean(activeSelection);
    const strokeOpacity = isSelected ? 0.65 : hasSelection ? 0.14 : 0.34;

    const d = `M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`;

    return (
      <path
        d={d}
        fill="none"
        stroke={payload?.colorVar || "var(--chart-1)"}
        strokeWidth={Math.max(2, linkWidth)}
        strokeOpacity={strokeOpacity}
        style={{ cursor: "pointer", transition: "stroke-opacity 180ms ease" }}
        onClick={() => linkKey && toggleSelection({ type: "link", key: linkKey })}
        onMouseEnter={() => {
          if (canUseFinePointerHover() && linkKey) {
            setHoveredSelection({ type: "link", key: linkKey });
          }
        }}
        onMouseLeave={() => {
          if (canUseFinePointerHover()) setHoveredSelection(null);
        }}
      />
    );
  }

  return (
    <section
      aria-label="Who Funded What"
      className={`flex flex-col rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0 ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
          Who Funded What
        </h3>
        {pinnedSelection && (
          <button
            type="button"
            onClick={() => setPinnedSelection(null)}
            className="text-[11px] font-semibold text-leaf-700 hover:text-leaf-800 cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {inspectedSummary && (
        <div className="mt-2.5 pb-2.5 border-b border-ink-100 flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-ink-900 truncate">
            {inspectedSummary.title}
          </span>
          <strong className="font-bold text-ink-950 tabular-nums shrink-0">
            <NumberFlow
              value={flowProps.value}
              locales={flowProps.locales}
              format={flowProps.format}
              prefix={flowProps.prefix}
            />
          </strong>
        </div>
      )}

      <div className="mt-3 h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <Sankey
            data={{ nodes: fundingFlow.nodes, links: fundingFlow.links }}
            nodeWidth={10}
            nodePadding={14}
            margin={{ top: 8, right: 4, bottom: 8, left: 4 }}
            node={renderNode}
            link={renderLink}
          />
        </ResponsiveContainer>
      </div>
    </section>
  );
}
