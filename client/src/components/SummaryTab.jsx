import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { computeSummaryStats } from "@/lib/summaryStats";
import { SummaryFilterBar } from "@/components/summary/SummaryFilterBar";
import { SummarySection } from "@/components/summary/SummarySection";
import { SummaryBentoHeader } from "@/components/summary/SummaryBentoHeader";
import { SettlementProgressCard } from "@/components/summary/SettlementProgressCard";
import { TripHighlightsCard } from "@/components/summary/TripHighlightsCard";
import { PaidVsConsumedCard } from "@/components/summary/PaidVsConsumedCard";
import { WhoCarriedItCard } from "@/components/summary/WhoCarriedItCard";
import { CategoryBreakdownCard } from "@/components/summary/CategoryBreakdownCard";
import { TopExpensesCard } from "@/components/summary/TopExpensesCard";
import { SpendingDnaCard } from "@/components/summary/SpendingDnaCard";
import { ExpenseSizesCard } from "@/components/summary/ExpenseSizesCard";

export function SummaryTab({
  expenses = [],
  participants = [],
  settlements = [],
  settlementHistory = [],
  currency = "INR",
  selectedParticipantId = ""
}) {
  const [activeSection, setActiveSection] = useState("all");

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

  const populatedSections = [
    { id: "overview", label: "Overview" },
    { id: "people", label: "People" },
    { id: "spending", label: "Spending" }
  ];

  const hasSpendingDna = Boolean(stats.spendingDna?.show);

  return (
    <div className="space-y-5 pb-2">
      <SummaryFilterBar
        sections={populatedSections}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
      />

      {(activeSection === "all" || activeSection === "overview") && (
        <SummarySection id="overview" title="Overview">
          <SummaryBentoHeader stats={stats} currency={currency} />
          <SettlementProgressCard
            settlementProgress={stats.settlementProgress}
            currency={currency}
          />
          <TripHighlightsCard
            tripHighlights={stats.tripHighlights}
            currency={currency}
          />
        </SummarySection>
      )}

      {(activeSection === "all" || activeSection === "people") && (
        <SummarySection id="people" title="People">
          <PaidVsConsumedCard
            paidVsConsumed={stats.paidVsConsumed}
            currency={currency}
          />
          <WhoCarriedItCard
            whoCarriedIt={stats.whoCarriedIt}
            currency={currency}
          />
        </SummarySection>
      )}

      {(activeSection === "all" || activeSection === "spending") && (
        <SummarySection id="spending" title="Spending">
          <CategoryBreakdownCard
            categoryTreemap={stats.categoryTreemap}
            currency={currency}
            className={hasSpendingDna ? "" : "md:col-span-2"}
          />
          <TopExpensesCard
            topExpenses={stats.topExpenses}
            currency={currency}
          />
          {hasSpendingDna && (
            <SpendingDnaCard
              spendingDna={stats.spendingDna}
              currency={currency}
            />
          )}
          <ExpenseSizesCard
            expenseSizes={stats.expenseSizes}
            splitStyle={stats.splitStyle}
            currency={currency}
          />
        </SummarySection>
      )}
    </div>
  );
}

export default SummaryTab;
