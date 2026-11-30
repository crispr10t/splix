import { useMemo } from "react";
import { BarChart3 } from "lucide-react";
import { computeSummaryStats } from "@/lib/summaryStats";
import { SummaryBentoHeader } from "@/components/summary/SummaryBentoHeader";
import { CategoryMixCard } from "@/components/summary/CategoryMixCard";
import { PaidVsConsumedCard } from "@/components/summary/PaidVsConsumedCard";
import { SettlementProgressCard } from "@/components/summary/SettlementProgressCard";
import { SpendingTimelineCard } from "@/components/summary/SpendingTimelineCard";
import { FundingFlowCard } from "@/components/summary/FundingFlowCard";
import { PerPersonCategoryMixCard } from "@/components/summary/PerPersonCategoryMixCard";
import { TripSuperlativesRow } from "@/components/summary/TripSuperlativesRow";
import { SpendingDnaCard } from "@/components/summary/SpendingDnaCard";
import { BillSizeCard } from "@/components/summary/BillSizeCard";
import { SplitStyleCard } from "@/components/summary/SplitStyleCard";

export function SummaryTab({
  expenses = [],
  participants = [],
  settlements = [],
  settlementHistory = [],
  currency = "INR",
  selectedParticipantId = ""
}) {
  const stats = useMemo(
    () =>
      computeSummaryStats({
        expenses,
        participants,
        settlements,
        settlementHistory,
        selectedParticipantId
      }),
    [expenses, participants, settlements, settlementHistory, selectedParticipantId]
  );

  if (stats.expenseCount === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 p-8 text-center text-ink-500 text-sm">
        <BarChart3 className="mx-auto h-8 w-8 text-ink-300 mb-2" />
        <p className="font-semibold text-ink-900">No expenses yet</p>
        <p className="mt-1 text-xs text-ink-500">
          Add your first expense to unlock trip insights
        </p>
      </div>
    );
  }

  // Balance middle half-width pool so odd auto-hidden counts never leave an empty desktop slot
  const middlePoolCount =
    1 + // SettlementProgressCard
    (stats.fundingFlow.show ? 1 : 0) +
    (stats.perPersonCategoryMix.show ? 1 : 0) +
    (stats.spendingDna.show ? 1 : 0);
  const middleIsOdd = middlePoolCount % 2 === 1;

  const spanLastConditional =
    middleIsOdd &&
    (stats.spendingDna.show || stats.perPersonCategoryMix.show || stats.fundingFlow.show);

  const dnaClass =
    middleIsOdd && stats.spendingDna.show ? "md:col-span-2" : "";
  const perPersonClass =
    middleIsOdd && !stats.spendingDna.show && stats.perPersonCategoryMix.show
      ? "md:col-span-2"
      : "";
  const fundingClass =
    middleIsOdd &&
    !stats.spendingDna.show &&
    !stats.perPersonCategoryMix.show &&
    stats.fundingFlow.show
      ? "md:col-span-2"
      : "";
  const settlementClass = middleIsOdd && !spanLastConditional ? "md:col-span-2" : "";

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch pb-2">
      {/* Row 1 (Full width): Personal Bento Header */}
      <SummaryBentoHeader stats={stats} currency={currency} />

      {/* Row 2 (Full width, auto-hidden if < 2 distinct dates): Daily Spend & Cumulative Burn */}
      <SpendingTimelineCard timeline={stats.timeline} currency={currency} />

      {/* Tier 1 Core Pair */}
      <CategoryMixCard
        categories={stats.categories}
        totalSpendMinor={stats.totalSpendMinor}
        currency={currency}
      />
      <PaidVsConsumedCard
        participantBreakdown={stats.participantBreakdown}
        currency={currency}
        selectedParticipantId={selectedParticipantId}
      />

      {/* Trip Superlatives (Full width 4-tile Bento strip) */}
      <TripSuperlativesRow
        superlatives={stats.superlatives}
        expenseCount={stats.expenseCount}
        currency={currency}
      />

      {/* Balanced Middle Half-Width Bento Cards */}
      <SettlementProgressCard
        settlementProgress={stats.settlementProgress}
        currency={currency}
        className={settlementClass}
      />
      <FundingFlowCard
        fundingFlow={stats.fundingFlow}
        currency={currency}
        className={fundingClass}
      />
      <PerPersonCategoryMixCard
        perPersonCategoryMix={stats.perPersonCategoryMix}
        currency={currency}
        selectedParticipantId={selectedParticipantId}
        className={perPersonClass}
      />
      <SpendingDnaCard
        spendingDna={stats.spendingDna}
        currency={currency}
        className={dnaClass}
      />

      {/* Tier 3 Micro-Insights Pair */}
      <BillSizeCard billSizes={stats.billSizes} currency={currency} />
      <SplitStyleCard splitStyles={stats.splitStyles} />
    </div>
  );
}

export default SummaryTab;
