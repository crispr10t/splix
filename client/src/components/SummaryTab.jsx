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
import { SpendOverTimeCard } from "@/components/summary/SpendOverTimeCard";
import { RunningBalanceCard } from "@/components/summary/RunningBalanceCard";
import { CalendarHeatmapCard } from "@/components/summary/CalendarHeatmapCard";
import { SettlementFlowCard } from "@/components/summary/SettlementFlowCard";
import { DebtWebCard } from "@/components/summary/DebtWebCard";
import { MemberCategoryMatrixCard } from "@/components/summary/MemberCategoryMatrixCard";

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

  const hasSpendingDna = Boolean(stats.spendingDna?.show);
  const hasSpendOverTime = Boolean(stats.spendOverTime?.show);
  const hasRunningBalance = Boolean(stats.runningBalance?.show);
  const hasCalendarHeatmap = Boolean(
    stats.calendarHeatmap?.show && (stats.calendarHeatmap?.spanDays || 0) >= 14
  );
  const showTimeSection =
    hasSpendOverTime || hasRunningBalance || hasCalendarHeatmap;

  const hasSettlementFlow = Boolean(stats.settlementFlow?.show);
  const hasDebtWeb = Boolean(stats.debtWeb?.show);
  const hasMemberCategoryMatrix = Boolean(stats.memberCategoryMatrix?.show);
  const showFlowSection =
    hasSettlementFlow || hasDebtWeb || hasMemberCategoryMatrix;

  const populatedSections = [
    { id: "overview", label: "Overview" },
    { id: "people", label: "People" },
    { id: "spending", label: "Spending" },
    ...(showTimeSection ? [{ id: "time", label: "Time" }] : []),
    ...(showFlowSection ? [{ id: "flow", label: "Flow" }] : [])
  ];

  const effectiveActiveSection =
    activeSection === "all" || populatedSections.some((s) => s.id === activeSection)
      ? activeSection
      : "all";

  return (
    <div className="space-y-5 pb-2">
      <SummaryFilterBar
        sections={populatedSections}
        activeSection={effectiveActiveSection}
        onSelectSection={setActiveSection}
      />

      {(effectiveActiveSection === "all" || effectiveActiveSection === "overview") && (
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

      {(effectiveActiveSection === "all" || effectiveActiveSection === "people") && (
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

      {(effectiveActiveSection === "all" || effectiveActiveSection === "spending") && (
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

      {(effectiveActiveSection === "all" || effectiveActiveSection === "time") &&
        showTimeSection && (
          <SummarySection id="time" title="Time">
            {hasSpendOverTime && (
              <SpendOverTimeCard
                spendOverTime={stats.spendOverTime}
                currency={currency}
                className={hasRunningBalance ? "" : "md:col-span-2"}
              />
            )}
            {hasRunningBalance && (
              <RunningBalanceCard
                runningBalance={stats.runningBalance}
                currency={currency}
                className={hasSpendOverTime ? "" : "md:col-span-2"}
              />
            )}
            {hasCalendarHeatmap && (
              <CalendarHeatmapCard
                calendarHeatmap={stats.calendarHeatmap}
                currency={currency}
                className="md:col-span-2"
              />
            )}
          </SummarySection>
        )}

      {(effectiveActiveSection === "all" || effectiveActiveSection === "flow") &&
        showFlowSection && (
          <SummarySection id="flow" title="Flow">
            {hasSettlementFlow && (
              <SettlementFlowCard
                settlementFlow={stats.settlementFlow}
                currency={currency}
                className={hasDebtWeb ? "" : "md:col-span-2"}
              />
            )}
            {hasDebtWeb && (
              <DebtWebCard
                debtWeb={stats.debtWeb}
                currency={currency}
                className={hasSettlementFlow ? "" : "md:col-span-2"}
              />
            )}
            {hasMemberCategoryMatrix && (
              <MemberCategoryMatrixCard
                memberCategoryMatrix={stats.memberCategoryMatrix}
                currency={currency}
                className="md:col-span-2"
              />
            )}
          </SummarySection>
        )}
    </div>
  );
}

export default SummaryTab;
