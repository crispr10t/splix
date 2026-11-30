import { getCategory } from "../utils/categories.js";

const CHART_COLOR_VARS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)"
];

/**
 * Computes pure, memoizable summary metrics for the Summary tab Bento Grid.
 * Respects integer-minor currency math so floating-point drift cannot occur.
 */
export function computeSummaryStats({
  expenses = [],
  participants = [],
  settlements = [],
  settlementHistory = [],
  selectedParticipantId = ""
} = {}) {
  const safeExpenses = Array.isArray(expenses) ? expenses : [];
  const safeParticipants = Array.isArray(participants) ? participants : [];
  const safeSettlements = Array.isArray(settlements) ? settlements : [];
  const safeHistory = Array.isArray(settlementHistory) ? settlementHistory : [];

  const expenseCount = safeExpenses.length;
  const participantCount = safeParticipants.length;

  let totalSpendMinor = 0;
  let largestExpense = null;

  const memberMap = new Map(
    safeParticipants.map((p) => [
      p.id,
      {
        id: p.id,
        name: p.name,
        paidMinor: 0,
        consumedMinor: 0,
        billCount: 0
      }
    ])
  );

  const categoryTotals = new Map();

  for (const expense of safeExpenses) {
    const amountMinor = Math.round(Number(expense?.amountMinor || 0));
    totalSpendMinor += amountMinor;

    if (!largestExpense || amountMinor > largestExpense.amountMinor) {
      largestExpense = {
        id: expense?.id || "",
        title: expense?.title || "Expense",
        amountMinor
      };
    }

    const payer = memberMap.get(expense?.paidByParticipantId);
    if (payer) {
      payer.paidMinor += amountMinor;
      payer.billCount += 1;
    }

    for (const [pId, rawShare] of Object.entries(expense?.splitJson || {})) {
      const shareMinor = Math.round(Number(rawShare || 0));
      const consumer = memberMap.get(pId);
      if (consumer) {
        consumer.consumedMinor += shareMinor;
      }
    }

    const catId = expense?.category || "general";
    const prevCat = categoryTotals.get(catId) || { amountMinor: 0, count: 0 };
    categoryTotals.set(catId, {
      amountMinor: prevCat.amountMinor + amountMinor,
      count: prevCat.count + 1
    });
  }

  const rawAvgMinor = participantCount > 0 ? totalSpendMinor / participantCount : 0;
  const avgPerPersonMinor = participantCount > 0 ? Math.round(rawAvgMinor) : 0;

  // Paid vs Consumed sorted descending by highest Paid
  const participantBreakdown = Array.from(memberMap.values())
    .map((m) => ({
      ...m,
      netExpenseMinor: m.paidMinor - m.consumedMinor,
      paidDisplay: m.paidMinor / 100,
      consumedDisplay: m.consumedMinor / 100,
      paidSharePercent: totalSpendMinor > 0 ? Math.round((m.paidMinor / totalSpendMinor) * 100) : 0
    }))
    .sort((a, b) => {
      if (b.paidMinor !== a.paidMinor) return b.paidMinor - a.paidMinor;
      if (b.consumedMinor !== a.consumedMinor) return b.consumedMinor - a.consumedMinor;
      return (a.name || "").localeCompare(b.name || "", undefined, {
        sensitivity: "base",
        numeric: true
      });
    });

  // Active user personal stats (when an identity is selected)
  const activeMember = selectedParticipantId ? memberMap.get(selectedParticipantId) || null : null;
  let personal = null;

  if (activeMember) {
    const yourShareMinor = activeMember.consumedMinor;
    const youPaidMinor = activeMember.paidMinor;
    const youPaidPercent = totalSpendMinor > 0 ? Math.round((youPaidMinor / totalSpendMinor) * 100) : 0;

    let deltaPercent = 0;
    let deltaDirection = "neutral";
    let deltaLabel = "On avg";

    if (rawAvgMinor > 0 && expenseCount > 0) {
      const diffMinor = yourShareMinor - rawAvgMinor;
      deltaPercent = Math.round((diffMinor / rawAvgMinor) * 100);
      if (Math.abs(diffMinor) > 1 && deltaPercent !== 0) {
        if (deltaPercent > 0) {
          deltaDirection = "up";
          deltaLabel = `+${deltaPercent}% vs avg`;
        } else {
          deltaDirection = "down";
          deltaLabel = `${deltaPercent}% vs avg`;
        }
      }
    }

    personal = {
      participantId: activeMember.id,
      name: activeMember.name,
      yourShareMinor,
      youPaidMinor,
      youPaidPercent,
      youPaidBillCount: activeMember.billCount,
      deltaPercent,
      deltaDirection,
      deltaLabel
    };
  }

  // Category Mix (max 5 slices; group 6+ minor categories into Other)
  const rawCategories = Array.from(categoryTotals.entries())
    .filter(([, entry]) => entry.amountMinor > 0)
    .map(([id, entry]) => {
      const cat = getCategory(id);
      return {
        id,
        label: cat.label,
        shortLabel: cat.shortLabel,
        amountMinor: entry.amountMinor,
        count: entry.count
      };
    })
    .sort((a, b) => b.amountMinor - a.amountMinor);

  let groupedCategories = [];
  if (rawCategories.length > 5) {
    const topFour = rawCategories.slice(0, 4);
    const tail = rawCategories.slice(4);
    const tailAmountMinor = tail.reduce((sum, item) => sum + item.amountMinor, 0);
    const tailCount = tail.reduce((sum, item) => sum + item.count, 0);
    const hasGeneralInTop = topFour.some((item) => item.id === "general");

    groupedCategories = [
      ...topFour,
      {
        id: "other_grouped",
        label: hasGeneralInTop ? "Other categories" : "Other",
        shortLabel: "Other",
        amountMinor: tailAmountMinor,
        count: tailCount
      }
    ];
  } else {
    groupedCategories = rawCategories;
  }

  const categories = groupedCategories.map((item, index) => {
    const exactPercent = totalSpendMinor > 0 ? (item.amountMinor / totalSpendMinor) * 100 : 0;
    const percent = totalSpendMinor > 0 ? Math.round(exactPercent) : 0;
    return {
      ...item,
      value: item.amountMinor / 100,
      percent,
      exactPercent,
      colorVar: CHART_COLOR_VARS[index % CHART_COLOR_VARS.length]
    };
  });

  // Settlement Progress Gauge math
  const settledTotalMinor = safeHistory.reduce(
    (sum, s) => sum + Math.round(Number(s?.amountMinor || 0)),
    0
  );
  const remainingTotalMinor = safeSettlements.reduce(
    (sum, s) => sum + Math.round(Number(s?.amountMinor || 0)),
    0
  );
  const totalObligationMinor = settledTotalMinor + remainingTotalMinor;
  const progressPercent =
    totalObligationMinor === 0
      ? 100
      : Math.min(100, Math.max(0, Math.round((settledTotalMinor / totalObligationMinor) * 100)));

  const settlementProgress = {
    settledTotalMinor,
    remainingTotalMinor,
    totalObligationMinor,
    progressPercent,
    isAllSettled: remainingTotalMinor === 0 && expenseCount > 0,
    pendingCount: safeSettlements.length,
    completedCount: safeHistory.length
  };

  return {
    expenseCount,
    participantCount,
    totalSpendMinor,
    avgPerPersonMinor,
    personal,
    topPayer: participantBreakdown[0] || null,
    largestExpense,
    categories,
    participantBreakdown,
    settlementProgress
  };
}
