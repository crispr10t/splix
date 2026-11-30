import { getCategory } from "../utils/categories.js";

const CHART_COLOR_VARS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)"
];

function parseExpenseCalendarDate(expense) {
  const raw = expense?.date || expense?.createdAt;
  if (!raw) return null;
  const d =
    typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? new Date(`${raw}T00:00:00`)
      : new Date(raw);
  if (Number.isNaN(d.getTime())) return null;

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const dateKey = `${year}-${month}-${day}`;
  const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const localMidTs = new Date(year, d.getMonth(), d.getDate()).getTime();
  return { dateKey, label, localMidTs };
}

/**
 * Classifies an expense split into "equal", "exact", or "percent".
 * Honors explicit `splitMode` if provided, otherwise infers from `splitJson`.
 */
export function classifySplitMode(expense) {
  const explicit = String(expense?.splitMode || "").toLowerCase();
  if (explicit === "even" || explicit === "equal") return "equal";
  if (explicit === "amount" || explicit === "exact") return "exact";
  if (explicit === "percentage" || explicit === "percent") return "percent";

  const amountMinor = Math.round(Number(expense?.amountMinor || 0));
  const shares = Object.values(expense?.splitJson || {}).map((v) =>
    Math.round(Number(v || 0))
  );
  if (shares.length <= 1) return "equal";

  const maxShare = Math.max(...shares);
  const minShare = Math.min(...shares);
  if (maxShare - minShare <= 1) return "equal";

  if (amountMinor > 0) {
    const matchesWholePercent = shares.every((share) => {
      const approxPct = Math.round((share / amountMinor) * 100);
      const expectedShare = Math.round((amountMinor * approxPct) / 100);
      return Math.abs(share - expectedShare) <= 1;
    });
    if (matchesWholePercent) return "percent";
  }

  return "exact";
}

/**
 * Computes pure, memoizable summary metrics for the Summary tab Bento Grid (Tiers 1–3).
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
        billCount: 0,
        consumedByCat: new Map()
      }
    ])
  );

  const categoryTotals = new Map();
  const dayBuckets = new Map();
  const payerCatMatrix = new Map(); // `${payerId}::${catId}` -> minor
  const splitCounts = { equal: 0, exact: 0, percent: 0 };
  const billSizeBuckets = [
    { id: "lt250", count: 0, totalMinor: 0 },
    { id: "250to1k", count: 0, totalMinor: 0 },
    { id: "1kto5k", count: 0, totalMinor: 0 },
    { id: "5kplus", count: 0, totalMinor: 0 }
  ];

  for (const expense of safeExpenses) {
    const amountMinor = Math.round(Number(expense?.amountMinor || 0));
    totalSpendMinor += amountMinor;

    const catId = expense?.category || "general";
    const payerId = expense?.paidByParticipantId || "";

    if (!largestExpense || amountMinor > largestExpense.amountMinor) {
      largestExpense = {
        id: expense?.id || "",
        title: expense?.title || "Expense",
        amountMinor,
        paidByParticipantId: payerId
      };
    }

    const payer = memberMap.get(payerId);
    if (payer) {
      payer.paidMinor += amountMinor;
      payer.billCount += 1;

      if (amountMinor > 0) {
        const flowKey = `${payerId}::${catId}`;
        payerCatMatrix.set(flowKey, (payerCatMatrix.get(flowKey) || 0) + amountMinor);
      }
    }

    for (const [pId, rawShare] of Object.entries(expense?.splitJson || {})) {
      const shareMinor = Math.round(Number(rawShare || 0));
      const consumer = memberMap.get(pId);
      if (consumer) {
        consumer.consumedMinor += shareMinor;
        consumer.consumedByCat.set(
          catId,
          (consumer.consumedByCat.get(catId) || 0) + shareMinor
        );
      }
    }

    const prevCat = categoryTotals.get(catId) || { amountMinor: 0, count: 0 };
    categoryTotals.set(catId, {
      amountMinor: prevCat.amountMinor + amountMinor,
      count: prevCat.count + 1
    });

    // Timeline bucketing
    const parsedDate = parseExpenseCalendarDate(expense);
    if (parsedDate) {
      const existingDay = dayBuckets.get(parsedDate.dateKey) || {
        dateKey: parsedDate.dateKey,
        label: parsedDate.label,
        localMidTs: parsedDate.localMidTs,
        dailyMinor: 0,
        billCount: 0
      };
      existingDay.dailyMinor += amountMinor;
      existingDay.billCount += 1;
      dayBuckets.set(parsedDate.dateKey, existingDay);
    }

    // Bill size bucketing
    if (amountMinor < 25000) {
      billSizeBuckets[0].count += 1;
      billSizeBuckets[0].totalMinor += amountMinor;
    } else if (amountMinor < 100000) {
      billSizeBuckets[1].count += 1;
      billSizeBuckets[1].totalMinor += amountMinor;
    } else if (amountMinor < 500000) {
      billSizeBuckets[2].count += 1;
      billSizeBuckets[2].totalMinor += amountMinor;
    } else {
      billSizeBuckets[3].count += 1;
      billSizeBuckets[3].totalMinor += amountMinor;
    }

    // Split style classification
    const splitMode = classifySplitMode(expense);
    splitCounts[splitMode] += 1;
  }

  const rawAvgMinor = participantCount > 0 ? totalSpendMinor / participantCount : 0;
  const avgPerPersonMinor = participantCount > 0 ? Math.round(rawAvgMinor) : 0;

  // Paid vs Consumed sorted descending by highest Paid
  const participantBreakdown = Array.from(memberMap.values())
    .map((m) => ({
      id: m.id,
      name: m.name,
      paidMinor: m.paidMinor,
      consumedMinor: m.consumedMinor,
      billCount: m.billCount,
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

  // Active user personal stats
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

  const rawCatToGroupedId = new Map();
  let groupedCategories = [];
  if (rawCategories.length > 5) {
    const topFour = rawCategories.slice(0, 4);
    const tail = rawCategories.slice(4);
    const tailAmountMinor = tail.reduce((sum, item) => sum + item.amountMinor, 0);
    const tailCount = tail.reduce((sum, item) => sum + item.count, 0);
    const hasGeneralInTop = topFour.some((item) => item.id === "general");

    for (const item of topFour) rawCatToGroupedId.set(item.id, item.id);
    for (const item of tail) rawCatToGroupedId.set(item.id, "other_grouped");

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
    for (const item of rawCategories) rawCatToGroupedId.set(item.id, item.id);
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

  const categoryColorById = new Map(categories.map((c) => [c.id, c.colorVar]));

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

  // Tier 2A: Daily Spend & Cumulative Burn Timeline
  const sortedDays = Array.from(dayBuckets.values()).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );
  let runningTotalMinor = 0;
  let peakDay = null;
  for (const day of sortedDays) {
    runningTotalMinor += day.dailyMinor;
    day.cumulativeMinor = runningTotalMinor;
    day.dailyDisplay = day.dailyMinor / 100;
    day.cumulativeDisplay = day.cumulativeMinor / 100;
    if (!peakDay || day.dailyMinor > peakDay.dailyMinor) {
      peakDay = day;
    }
  }
  const daysWithPeak = sortedDays.map((day) => ({
    ...day,
    isPeak: Boolean(peakDay && day.dateKey === peakDay.dateKey)
  }));
  const daySpan =
    sortedDays.length >= 2
      ? Math.max(
          sortedDays.length,
          Math.round(
            (sortedDays[sortedDays.length - 1].localMidTs - sortedDays[0].localMidTs) /
              86400000
          ) + 1
        )
      : sortedDays.length;

  const timeline = {
    show: sortedDays.length >= 2,
    days: daysWithPeak,
    peakDay: peakDay
      ? {
          dateKey: peakDay.dateKey,
          label: peakDay.label,
          dailyMinor: peakDay.dailyMinor,
          billCount: peakDay.billCount
        }
      : null,
    totalMinor: runningTotalMinor,
    daySpan
  };

  // Tier 2B: Who Funded What (Allocation Sankey)
  const activePayers = participantBreakdown.filter((m) => m.paidMinor > 0);
  const showFundingFlow =
    expenseCount >= 2 && (activePayers.length >= 2 || rawCategories.length >= 2);

  let fundingFlow = { show: false, nodes: [], links: [], topFlow: null };
  if (showFundingFlow) {
    const topPayers = activePayers.slice(0, 5);
    const tailPayers = activePayers.slice(5);
    const payerIdToNodeKey = new Map();
    const payerNodes = topPayers.map((p, idx) => {
      payerIdToNodeKey.set(p.id, `payer:${p.id}`);
      return {
        key: `payer:${p.id}`,
        name: p.name,
        kind: "payer",
        amountMinor: p.paidMinor,
        colorVar: CHART_COLOR_VARS[idx % CHART_COLOR_VARS.length]
      };
    });
    if (tailPayers.length > 0) {
      const tailPaid = tailPayers.reduce((s, p) => s + p.paidMinor, 0);
      for (const p of tailPayers) payerIdToNodeKey.set(p.id, "payer:others");
      payerNodes.push({
        key: "payer:others",
        name: "Others",
        kind: "payer",
        amountMinor: tailPaid,
        colorVar: "var(--chart-neutral)"
      });
    }

    const catNodes = categories.map((c) => ({
      key: `cat:${c.id}`,
      name: c.shortLabel,
      fullLabel: c.label,
      kind: "category",
      amountMinor: c.amountMinor,
      colorVar: c.colorVar
    }));

    const nodes = [...payerNodes, ...catNodes];
    const nodeIndexByKey = new Map(nodes.map((n, idx) => [n.key, idx]));
    const aggregatedLinks = new Map();

    for (const [matrixKey, amountMinor] of payerCatMatrix.entries()) {
      const [pId, rawCatId] = matrixKey.split("::");
      const pNodeKey = payerIdToNodeKey.get(pId);
      const groupedCatId = rawCatToGroupedId.get(rawCatId) || rawCatId;
      const cNodeKey = `cat:${groupedCatId}`;
      if (!pNodeKey || !nodeIndexByKey.has(cNodeKey)) continue;

      const linkKey = `${pNodeKey}->${cNodeKey}`;
      aggregatedLinks.set(linkKey, (aggregatedLinks.get(linkKey) || 0) + amountMinor);
    }

    const links = Array.from(aggregatedLinks.entries())
      .filter(([, amountMinor]) => amountMinor > 0)
      .map(([linkKey, amountMinor]) => {
        const [sourceKey, targetKey] = linkKey.split("->");
        const source = nodeIndexByKey.get(sourceKey);
        const target = nodeIndexByKey.get(targetKey);
        const sourceNode = nodes[source];
        const targetNode = nodes[target];
        return {
          source,
          target,
          value: amountMinor / 100,
          amountMinor,
          sourceKey,
          targetKey,
          sourceName: sourceNode.name,
          targetName: targetNode.fullLabel || targetNode.name,
          colorVar: targetNode.colorVar
        };
      })
      .sort((a, b) => b.amountMinor - a.amountMinor);

    fundingFlow = {
      show: links.length > 0,
      nodes,
      links,
      topFlow: links[0] || null
    };
  }

  // Tier 2C: Per-Person Category Mix (100% Stacked Horizontal Bar)
  const showPerPersonCategoryMix = rawCategories.length >= 2;
  const perPersonCategoryMix = {
    show: showPerPersonCategoryMix,
    categories,
    members: participantBreakdown.map((m) => {
      const rawMember = memberMap.get(m.id);
      const groupedTotals = new Map();
      for (const [rawCatId, minor] of rawMember.consumedByCat.entries()) {
        const groupedId = rawCatToGroupedId.get(rawCatId) || rawCatId;
        groupedTotals.set(groupedId, (groupedTotals.get(groupedId) || 0) + minor);
      }

      const totalConsumed = m.consumedMinor;
      const stackedRow = { id: m.id, name: m.name, totalConsumedMinor: totalConsumed };
      const breakdown = [];

      for (const cat of categories) {
        const catMinor = groupedTotals.get(cat.id) || 0;
        const pctExact = totalConsumed > 0 ? (catMinor / totalConsumed) * 100 : 0;
        stackedRow[cat.id] = pctExact;
        if (catMinor > 0) {
          breakdown.push({
            id: cat.id,
            label: cat.label,
            shortLabel: cat.shortLabel,
            amountMinor: catMinor,
            percent: Math.round(pctExact),
            colorVar: categoryColorById.get(cat.id) || "var(--chart-1)"
          });
        }
      }

      breakdown.sort((a, b) => b.amountMinor - a.amountMinor);

      return {
        ...stackedRow,
        breakdown
      };
    })
  };

  // Tier 3A: Trip Superlatives
  let banker = null;
  if (expenseCount > 0 && participantBreakdown.length > 0) {
    const byBills = [...participantBreakdown].sort((a, b) => {
      if (b.billCount !== a.billCount) return b.billCount - a.billCount;
      return b.paidMinor - a.paidMinor;
    });
    banker = {
      id: byBills[0].id,
      name: byBills[0].name,
      billCount: byBills[0].billCount,
      totalBills: expenseCount,
      paidMinor: byBills[0].paidMinor
    };
  }

  const nonZeroConsumers = participantBreakdown
    .filter((m) => m.consumedMinor > 0)
    .sort((a, b) => a.consumedMinor - b.consumedMinor);

  let budgetKing = null;
  if (nonZeroConsumers.length > 0) {
    const minConsumed = nonZeroConsumers[0].consumedMinor;
    const maxConsumed = nonZeroConsumers[nonZeroConsumers.length - 1].consumedMinor;
    if (maxConsumed - minConsumed <= Math.max(1, participantCount)) {
      budgetKing = {
        isEvenSplit: true,
        evenShareMinor: minConsumed
      };
    } else {
      const lowest = nonZeroConsumers[0];
      const belowAvgPercent =
        rawAvgMinor > 0
          ? Math.max(0, Math.round(((rawAvgMinor - lowest.consumedMinor) / rawAvgMinor) * 100))
          : 0;
      budgetKing = {
        isEvenSplit: false,
        id: lowest.id,
        name: lowest.name,
        consumedMinor: lowest.consumedMinor,
        belowAvgPercent
      };
    }
  } else {
    budgetKing = { isEvenSplit: true, evenShareMinor: 0 };
  }

  const superlatives = {
    banker,
    biggestSplurge: largestExpense
      ? {
          ...largestExpense,
          payerName: memberMap.get(largestExpense.paidByParticipantId)?.name || "Member"
        }
      : null,
    budgetKing,
    avgBillMinor: expenseCount > 0 ? Math.round(totalSpendMinor / expenseCount) : 0
  };

  // Tier 3B: Trip Spending DNA (Circle Radar Chart, >= 3 distinct categories)
  const topConsumer =
    [...participantBreakdown].sort((a, b) => b.consumedMinor - a.consumedMinor)[0] || null;
  const dnaSubject = activeMember || (topConsumer ? memberMap.get(topConsumer.id) : null);
  const dnaAxes = rawCategories.slice(0, 6).map((cat) => {
    const groupAvgMinor = participantCount > 0 ? Math.round(cat.amountMinor / participantCount) : 0;
    const personalMinor = dnaSubject ? dnaSubject.consumedByCat.get(cat.id) || 0 : 0;
    return {
      id: cat.id,
      label: cat.label,
      shortLabel: cat.shortLabel,
      groupAvgMinor,
      personalMinor,
      groupAvgDisplay: groupAvgMinor / 100,
      personalDisplay: personalMinor / 100
    };
  });

  const spendingDna = {
    show: rawCategories.length >= 3,
    isPersonal: Boolean(activeMember),
    compareName: activeMember ? "Your Share" : dnaSubject?.name || "Top Member",
    axes: dnaAxes
  };

  // Tier 3C: Bill Size Distribution
  const billSizes = {
    buckets: billSizeBuckets
  };

  // Tier 3D: Split Style Micro-Bar
  const splitStyles = {
    total: expenseCount,
    items: [
      {
        id: "equal",
        label: "Equal",
        count: splitCounts.equal,
        percent: expenseCount > 0 ? Math.round((splitCounts.equal / expenseCount) * 100) : 0,
        colorVar: "var(--chart-1)"
      },
      {
        id: "exact",
        label: "Exact",
        count: splitCounts.exact,
        percent: expenseCount > 0 ? Math.round((splitCounts.exact / expenseCount) * 100) : 0,
        colorVar: "var(--chart-2)"
      },
      {
        id: "percent",
        label: "%",
        count: splitCounts.percent,
        percent: expenseCount > 0 ? Math.round((splitCounts.percent / expenseCount) * 100) : 0,
        colorVar: "var(--chart-3)"
      }
    ]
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
    settlementProgress,
    timeline,
    fundingFlow,
    perPersonCategoryMix,
    superlatives,
    spendingDna,
    billSizes,
    splitStyles
  };
}
