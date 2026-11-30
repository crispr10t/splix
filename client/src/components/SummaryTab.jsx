import { useMemo } from "react";
import { BarChart3 } from "lucide-react";
import { computeSummaryStats } from "@/lib/summaryStats";
import { SummaryBentoHeader } from "@/components/summary/SummaryBentoHeader";
import { CategoryMixCard } from "@/components/summary/CategoryMixCard";
import { PaidVsConsumedCard } from "@/components/summary/PaidVsConsumedCard";
import { SettlementProgressCard } from "@/components/summary/SettlementProgressCard";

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

  return (
    <div className="space-y-4 pb-2">
      {/* Row 1 (Full width): Personal Bento Header (4 stat tiles) */}
      <SummaryBentoHeader stats={stats} currency={currency} />

      {/* Row 2 (2 columns on desktop): Category Mix + Paid vs. Consumed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
      </div>

      {/* Row 3 (Full width): Settlement Progress Semi-Radial Gauge */}
      <SettlementProgressCard
        settlementProgress={stats.settlementProgress}
        currency={currency}
      />
    </div>
  );
}

export default SummaryTab;
