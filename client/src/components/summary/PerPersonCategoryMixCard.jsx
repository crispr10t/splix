import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { money } from "@/utils/format";

const MAX_COLLAPSED_MEMBERS = 6;

function canUseFinePointerHover() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export function PerPersonCategoryMixCard({
  perPersonCategoryMix,
  currency,
  selectedParticipantId = "",
  className = ""
}) {
  const [showAll, setShowAll] = useState(false);
  const [pinnedId, setPinnedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);

  const members = perPersonCategoryMix?.members || [];
  const categories = perPersonCategoryMix?.categories || [];

  const hasMore = members.length > MAX_COLLAPSED_MEMBERS;
  const visibleMembers = useMemo(
    () => (showAll ? members : members.slice(0, MAX_COLLAPSED_MEMBERS)),
    [members, showAll]
  );

  const activeId = useMemo(() => {
    const candidate = pinnedId || hoveredId;
    if (candidate && members.some((m) => m.id === candidate)) return candidate;
    if (selectedParticipantId && members.some((m) => m.id === selectedParticipantId)) {
      return selectedParticipantId;
    }
    return members[0]?.id || null;
  }, [pinnedId, hoveredId, selectedParticipantId, members]);

  const activeMember = useMemo(
    () => members.find((m) => m.id === activeId) || null,
    [members, activeId]
  );

  if (!perPersonCategoryMix?.show || categories.length < 2) {
    return null;
  }

  function toggleMember(id) {
    setPinnedId((curr) => (curr === id ? null : id));
  }

  const topCategories = (activeMember?.breakdown || []).slice(0, 3);

  return (
    <section
      aria-label="Per-Person Category Mix"
      className={`flex flex-col rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
          Per-Person Category Mix
        </h3>
        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-ink-500">
          {categories.slice(0, 4).map((cat) => (
            <span key={cat.id} className="inline-flex items-center gap-1">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: cat.colorVar }}
              />
              <span className="truncate max-w-[68px]">{cat.shortLabel}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Tap-to-inspect readout */}
      {activeMember && (
        <div className="mt-2.5 pb-2.5 border-b border-ink-100 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="font-semibold text-ink-900">{activeMember.name}</span>
              {selectedParticipantId === activeMember.id && (
                <span className="ml-1 text-[11px] font-normal text-ink-400">(You)</span>
              )}
            </div>
            {pinnedId && (
              <button
                type="button"
                onClick={() => setPinnedId(null)}
                className="text-[11px] font-semibold text-leaf-700 hover:text-leaf-800 cursor-pointer shrink-0"
              >
                Reset
              </button>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-ink-500 tabular-nums leading-snug">
            {topCategories.length > 0
              ? topCategories
                  .map((c) => `${c.shortLabel} ${c.percent}% (${money(c.amountMinor, currency)})`)
                  .join(" · ")
              : "No consumed share yet"}
          </p>
        </div>
      )}

      {/* 100% Stacked Horizontal Bars */}
      <div className="mt-3 space-y-2">
        {visibleMembers.map((member) => {
          const isYou = selectedParticipantId === member.id;
          const isInspected = activeId === member.id;
          const isDimmed = Boolean(pinnedId && pinnedId !== member.id);

          return (
            <button
              key={member.id}
              type="button"
              onClick={() => toggleMember(member.id)}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse" && canUseFinePointerHover()) {
                  setHoveredId(member.id);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse" && canUseFinePointerHover()) {
                  setHoveredId(null);
                }
              }}
              className={`w-full rounded-xl px-2 py-1.5 text-left transition-colors cursor-pointer ${
                isInspected ? "bg-ink-50/90" : "hover:bg-ink-50/60"
              } ${isDimmed ? "opacity-55" : "opacity-100"}`}
            >
              <div className="flex items-center justify-between gap-2 text-xs mb-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="font-medium text-ink-900 truncate">{member.name}</span>
                  {isYou && (
                    <span className="text-[11px] font-normal text-ink-400 shrink-0">(You)</span>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-ink-700 tabular-nums shrink-0">
                  {money(member.totalConsumedMinor, currency)}
                </span>
              </div>

              <div
                className="h-2.5 w-full rounded-full overflow-hidden flex gap-px"
                style={{ backgroundColor: "var(--chart-track)" }}
              >
                {member.breakdown.map((seg) => (
                  <div
                    key={seg.id}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-200"
                    style={{
                      width: `${member[seg.id] || 0}%`,
                      backgroundColor: seg.colorVar
                    }}
                    title={`${seg.label}: ${seg.percent}%`}
                  />
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {hasMore && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="mt-2 inline-flex items-center justify-center gap-1 self-center rounded-lg px-3 py-1.5 text-xs font-semibold text-leaf-700 hover:bg-ink-50 transition-colors cursor-pointer"
        >
          <span>{showAll ? "Show top 6" : `Show all ${members.length} members`}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              showAll ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
    </section>
  );
}
