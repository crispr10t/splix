import { getCategory } from "../utils/categories.js";

const CHART_COLOR_VARS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)"
];

const PERSON_COLOR_VARS = [
  "var(--chart-person-1)",
  "var(--chart-person-2)",
  "var(--chart-person-3)",
  "var(--chart-person-4)",
  "var(--chart-person-5)"
];

/**
 * Largest-remainder (Hamilton) percentage rounding so integer slices always sum to 100%.
 */
export function allocateRoundedPercents(values = []) {
  const safe = values.map((v) => Math.max(0, Number(v || 0)));
  const total = safe.reduce((s, v) => s + v, 0);
  if (total <= 0 || safe.length === 0) {
    return safe.map(() => 0);
  }
  const exact = safe.map((v) => (v / total) * 100);
  const floors = exact.map((p) => Math.floor(p));
  let remainder = 100 - floors.reduce((s, p) => s + p, 0);
  const order = exact
    .map((p, idx) => ({ idx, frac: p - floors[idx], val: safe[idx] }))
    .sort((a, b) => {
      if (b.frac !== a.frac) return b.frac - a.frac;
      if (b.val !== a.val) return b.val - a.val;
      return a.idx - b.idx;
    });

  for (let i = 0; i < order.length && remainder > 0; i++) {
    floors[order[i].idx] += 1;
    remainder -= 1;
  }
  return floors;
}

function parseExpenseDateObj(raw) {
  if (!raw) return null;
  const d =
    typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? new Date(`${raw}T00:00:00`)
      : new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseExpenseCalendarDate(expense) {
  const d = parseExpenseDateObj(expense?.date || expense?.createdAt);
  if (!d) return null;

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const dateKey = `${year}-${month}-${day}`;
  const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const localMidTs = new Date(year, d.getMonth(), d.getDate()).getTime();
  return { dateKey, label, localMidTs, timestamp: d.getTime() };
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
 * Computes pure, memoizable summary metrics for the Summary tab.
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
        settledDeltaMinor: 0,
        billCount: 0,
        consumedByCat: new Map()
      }
    ])
  );

  const categoryTotals = new Map();
  const categoryExpensesMap = new Map();
  const dayBuckets = new Map();
  const splitCounts = { equal: 0, exact: 0, percent: 0 };
  const billSizeBuckets = [
    { id: "lt250", count: 0, totalMinor: 0 },
    { id: "250to1k", count: 0, totalMinor: 0 },
    { id: "1kto5k", count: 0, totalMinor: 0 },
    { id: "5kplus", count: 0, totalMinor: 0 }
  ];

  const chronologicalExpenses = [];
  const pairwiseDebts = new Map();

  safeExpenses.forEach((expense, idx) => {
    const amountMinor = Math.round(Number(expense?.amountMinor || 0));
    totalSpendMinor += amountMinor;

    const catId = expense?.category || "general";
    const payerId = expense?.paidByParticipantId || "";
    const payerName = memberMap.get(payerId)?.name || "Member";

    if (!largestExpense || amountMinor > largestExpense.amountMinor) {
      largestExpense = {
        id: expense?.id || "",
        title: expense?.title || "Expense",
        amountMinor,
        paidByParticipantId: payerId,
        payerName,
        isPayerYou: Boolean(selectedParticipantId && payerId === selectedParticipantId)
      };
    }

    const payer = memberMap.get(payerId);
    if (payer) {
      payer.paidMinor += amountMinor;
      payer.billCount += 1;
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
      if (payerId && pId && pId !== payerId && shareMinor > 0) {
        const pairKey = pId < payerId ? `${pId}|${payerId}` : `${payerId}|${pId}`;
        const signed = pId < payerId ? shareMinor : -shareMinor;
        pairwiseDebts.set(pairKey, (pairwiseDebts.get(pairKey) || 0) + signed);
      }
    }

    const prevCat = categoryTotals.get(catId) || { amountMinor: 0, count: 0 };
    categoryTotals.set(catId, {
      amountMinor: prevCat.amountMinor + amountMinor,
      count: prevCat.count + 1
    });

    const parsedDate = parseExpenseCalendarDate(expense);

    if (amountMinor > 0) {
      const list = categoryExpensesMap.get(catId) || [];
      list.push({
        id: expense?.id || `exp-${idx}`,
        title: expense?.title || "Expense",
        name: expense?.title || "Expense",
        amountMinor,
        payerId,
        payerName,
        isCurrentUserPayer: Boolean(
          selectedParticipantId && payerId === selectedParticipantId
        ),
        dateLabel: parsedDate?.label || "",
        ts: parsedDate?.timestamp ?? idx,
        categoryId: catId
      });
      categoryExpensesMap.set(catId, list);
    }

    // Timeline bucketing
    if (parsedDate) {
      const existingDay = dayBuckets.get(parsedDate.dateKey) || {
        dateKey: parsedDate.dateKey,
        label: parsedDate.label,
        localMidTs: parsedDate.localMidTs,
        dailyMinor: 0,
        billCount: 0,
        topBillMinor: -1,
        topBillTitle: ""
      };
      existingDay.dailyMinor += amountMinor;
      existingDay.billCount += 1;
      if (amountMinor > existingDay.topBillMinor) {
        existingDay.topBillMinor = amountMinor;
        existingDay.topBillTitle = expense?.title || "Expense";
      }
      dayBuckets.set(parsedDate.dateKey, existingDay);
    }

    const createdAtObj = parseExpenseDateObj(expense?.createdAt);
    chronologicalExpenses.push({
      expense,
      idx,
      ts: parsedDate?.timestamp ?? idx,
      createdAtMs: createdAtObj ? createdAtObj.getTime() : idx,
      dateLabel: parsedDate?.label || "",
      payerId,
      payerName,
      catId,
      amountMinor
    });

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
  });

  // Track recorded settlements per member so tooltips reconcile with live Net Balances
  for (const s of safeHistory) {
    const amt = Math.round(Number(s?.amountMinor || 0));
    if (amt <= 0) continue;
    const fromMember = memberMap.get(s?.fromParticipantId);
    const toMember = memberMap.get(s?.toParticipantId);
    if (fromMember) fromMember.settledDeltaMinor += amt;
    if (toMember) toMember.settledDeltaMinor -= amt;
  }

  const rawAvgMinor = participantCount > 0 ? totalSpendMinor / participantCount : 0;
  const avgPerPersonMinor = participantCount > 0 ? Math.round(rawAvgMinor) : 0;
  const avgBillMinor = expenseCount > 0 ? Math.round(totalSpendMinor / expenseCount) : 0;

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

  // Group 2A: Paid vs. Consumed Dumbbell series (sorted descending by netGap = paid - consumed)
  const paidVsConsumed = Array.from(memberMap.values())
    .map((m) => {
      const isCurrentUser = Boolean(selectedParticipantId && m.id === selectedParticipantId);
      const netGapMinor = m.paidMinor - m.consumedMinor;
      const settledDeltaMinor = m.settledDeltaMinor || 0;
      const afterSettlementsMinor = netGapMinor + settledDeltaMinor;
      return {
        id: m.id,
        name: m.name,
        isCurrentUser,
        displayName: isCurrentUser ? `${m.name} (You)` : m.name,
        paidMinor: m.paidMinor,
        consumedMinor: m.consumedMinor,
        netGapMinor,
        settledDeltaMinor,
        afterSettlementsMinor,
        paid: m.paidMinor / 100,
        consumed: m.consumedMinor / 100,
        netGap: netGapMinor / 100,
        billsPaid: m.billCount
      };
    })
    .sort((a, b) => {
      if (b.netGapMinor !== a.netGapMinor) return b.netGapMinor - a.netGapMinor;
      return (a.name || "").localeCompare(b.name || "", undefined, {
        sensitivity: "base",
        numeric: true
      });
    });

  // Group 2B: Who Carried It Padded Donut (payers only, fixed per-person color rank by Amount)
  const activePayers = Array.from(memberMap.values()).filter(
    (m) => m.billCount > 0 || m.paidMinor > 0
  );

  const payersByAmount = [...activePayers].sort((a, b) => {
    if (b.paidMinor !== a.paidMinor) return b.paidMinor - a.paidMinor;
    if (b.billCount !== a.billCount) return b.billCount - a.billCount;
    return (a.name || "").localeCompare(b.name || "", undefined, {
      sensitivity: "base",
      numeric: true
    });
  });

  const payerColorIndexMap = new Map();
  payersByAmount.forEach((m, idx) => {
    payerColorIndexMap.set(m.id, idx < 5 ? idx : -1);
  });

  // Stable full-group People color map so payers match Who Carried It across cards
  const personColorIndexMap = new Map(payerColorIndexMap);
  let nextFreePersonSlot = payersByAmount.length < 5 ? payersByAmount.length : -1;
  for (const m of participantBreakdown) {
    if (!personColorIndexMap.has(m.id)) {
      if (nextFreePersonSlot >= 0 && nextFreePersonSlot < 5) {
        personColorIndexMap.set(m.id, nextFreePersonSlot);
        nextFreePersonSlot += 1;
      } else {
        personColorIndexMap.set(m.id, -1);
      }
    }
  }

  function buildCarriedSlices(mode) {
    const sorted =
      mode === "amount"
        ? payersByAmount
        : [...activePayers].sort((a, b) => {
            if (b.billCount !== a.billCount) return b.billCount - a.billCount;
            if (b.paidMinor !== a.paidMinor) return b.paidMinor - a.paidMinor;
            return (a.name || "").localeCompare(b.name || "", undefined, {
              sensitivity: "base",
              numeric: true
            });
          });

    const needsGrouping = sorted.length > 6;
    const head = needsGrouping ? sorted.slice(0, 5) : sorted;
    const tail = needsGrouping ? sorted.slice(5) : [];

    const combined = head.map((m) => {
      const isCurrentUser = Boolean(selectedParticipantId && m.id === selectedParticipantId);
      const fixedIndex = payerColorIndexMap.get(m.id) ?? -1;
      return {
        id: m.id,
        name: m.name,
        isCurrentUser,
        displayName: isCurrentUser ? `${m.name} (You)` : m.name,
        isOthers: false,
        paidMinor: m.paidMinor,
        billsPaid: m.billCount,
        colorIndex: fixedIndex
      };
    });

    if (tail.length > 0) {
      combined.push({
        id: "others",
        name: "Others",
        isCurrentUser: false,
        displayName: "Others",
        isOthers: true,
        paidMinor: tail.reduce((sum, m) => sum + m.paidMinor, 0),
        billsPaid: tail.reduce((sum, m) => sum + m.billCount, 0),
        colorIndex: -1
      });
    }

    const amountPercents = allocateRoundedPercents(combined.map((s) => s.paidMinor));
    const billsPercents = allocateRoundedPercents(combined.map((s) => s.billsPaid));

    return combined.map((slice, idx) => {
      const colorVar =
        slice.colorIndex >= 0
          ? PERSON_COLOR_VARS[slice.colorIndex % PERSON_COLOR_VARS.length]
          : "var(--chart-neutral)";
      const amountPercent = amountPercents[idx] ?? 0;
      const billsPercent = billsPercents[idx] ?? 0;

      return {
        ...slice,
        value: mode === "amount" ? slice.paidMinor / 100 : slice.billsPaid,
        percent: mode === "amount" ? amountPercent : billsPercent,
        amountPercent,
        billsPercent,
        colorVar
      };
    });
  }

  const whoCarriedIt = {
    payersCount: activePayers.length,
    totalMembersCount: participantCount,
    totalBills: expenseCount,
    totalSpendMinor,
    isRose: activePayers.length >= 3,
    amount: buildCarriedSlices("amount"),
    bills: buildCarriedSlices("bills")
  };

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
      const roundedPct = Math.round((diffMinor / rawAvgMinor) * 100);
      if (Math.abs(diffMinor) > 5 && Math.abs(roundedPct) > 1) {
        deltaPercent = roundedPct;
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

  // Hero Sparkline Series (only when >= 2 expenses exist)
  let heroSparklines = { show: false, tripSpend: [], personalShare: [] };
  if (expenseCount >= 2) {
    const sortedExp = [...chronologicalExpenses].sort((a, b) =>
      a.ts !== b.ts ? a.ts - b.ts : a.idx - b.idx
    );
    let cumTotal = 0;
    let cumShare = 0;
    const targetPersonId = selectedParticipantId || participantBreakdown[0]?.id || "";
    const tripSpend = [];
    const personalShare = [];

    sortedExp.forEach((item, i) => {
      const amt = Math.round(Number(item.expense?.amountMinor || 0));
      const share = targetPersonId
        ? Math.round(Number(item.expense?.splitJson?.[targetPersonId] || 0))
        : 0;
      cumTotal += amt;
      cumShare += share;
      tripSpend.push({
        index: i,
        label: item.dateLabel || `#${i + 1}`,
        value: cumTotal / 100,
        valueMinor: cumTotal
      });
      personalShare.push({
        index: i,
        label: item.dateLabel || `#${i + 1}`,
        value: cumShare / 100,
        valueMinor: cumShare
      });
    });

    heroSparklines = { show: true, tripSpend, personalShare };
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
    .sort((a, b) => {
      if (b.amountMinor !== a.amountMinor) return b.amountMinor - a.amountMinor;
      if (b.count !== a.count) return b.count - a.count;
      return (a.label || "").localeCompare(b.label || "", undefined, {
        sensitivity: "base"
      });
    });

  // Shared stable category-to-palette map (0..4 -> --chart-1..5, 5+ -> --chart-neutral)
  const categoryColorIndexMap = new Map();
  rawCategories.forEach((cat, idx) => {
    categoryColorIndexMap.set(cat.id, idx < 5 ? idx : -1);
  });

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

  // Sunburst Hierarchy (Category -> Individual Expenses, cap > 8 leaves into top 7 + Other)
  const groupedChildrenMap = new Map();
  for (const [rawCatId, expList] of categoryExpensesMap.entries()) {
    const groupedId = rawCatToGroupedId.get(rawCatId) || rawCatId;
    const acc = groupedChildrenMap.get(groupedId) || [];
    acc.push(...expList);
    groupedChildrenMap.set(groupedId, acc);
  }

  const sunburstData = {
    name: "All Categories",
    children: categories.map((cat) => {
      const catExpenses = [...(groupedChildrenMap.get(cat.id) || [])].sort(
        (a, b) => b.amountMinor - a.amountMinor
      );
      let leafItems = catExpenses;
      if (catExpenses.length > 8) {
        const topSeven = catExpenses.slice(0, 7);
        const remainder = catExpenses.slice(7);
        const remMinor = remainder.reduce((s, e) => s + e.amountMinor, 0);
        leafItems = [
          ...topSeven,
          {
            id: `${cat.id}-other-leaves`,
            name: `Other (${remainder.length} bills)`,
            amountMinor: remMinor,
            payerName: "Multiple"
          }
        ];
      }

      return {
        name: cat.shortLabel,
        fullLabel: cat.label,
        color: cat.colorVar,
        amountMinor: cat.amountMinor,
        percent: cat.percent,
        children: leafItems.map((exp) => ({
          name: exp.name,
          value: exp.amountMinor / 100,
          amountMinor: exp.amountMinor,
          payerName: exp.payerName,
          categoryLabel: cat.label
        }))
      };
    })
  };

  // Group 3A: Category Breakdown Treemap Hierarchy (guardrail >10 bills -> top 9 + Other)
  const treemapCatPercents = allocateRoundedPercents(rawCategories.map((c) => c.amountMinor));
  const categoryTreemap = {
    totalSpendMinor,
    categories: rawCategories.map((cat, catIdx) => {
      const colorIndex = categoryColorIndexMap.get(cat.id) ?? -1;
      const colorVar =
        colorIndex >= 0
          ? CHART_COLOR_VARS[colorIndex % CHART_COLOR_VARS.length]
          : "var(--chart-neutral)";
      const pct = treemapCatPercents[catIdx] ?? 0;

      const sortedExpenses = [...(categoryExpensesMap.get(cat.id) || [])].sort((a, b) => {
        if (b.amountMinor !== a.amountMinor) return b.amountMinor - a.amountMinor;
        return b.ts - a.ts;
      });

      let leafExpenses = sortedExpenses;
      if (sortedExpenses.length > 10) {
        const topNine = sortedExpenses.slice(0, 9);
        const remainder = sortedExpenses.slice(9);
        const remMinor = remainder.reduce((s, e) => s + e.amountMinor, 0);
        leafExpenses = [
          ...topNine,
          {
            id: `${cat.id}-other-bills`,
            title: `Other (${remainder.length} bills)`,
            name: `Other (${remainder.length} bills)`,
            amountMinor: remMinor,
            payerName: "Multiple",
            isCurrentUserPayer: false,
            dateLabel: "",
            isAggregate: true
          }
        ];
      }

      const topBill = leafExpenses[0] || null;
      const isSingleBill = cat.count === 1 && Boolean(topBill);

      return {
        id: cat.id,
        name: cat.shortLabel,
        fullLabel: cat.label,
        amountMinor: cat.amountMinor,
        value: cat.amountMinor / 100,
        pct,
        billCount: cat.count,
        colorIndex,
        colorVar,
        isSingleBill,
        singleExpense: isSingleBill
          ? {
              title: topBill.title,
              amountMinor: topBill.amountMinor,
              payerName: topBill.payerName,
              isCurrentUserPayer: Boolean(topBill.isCurrentUserPayer),
              dateLabel: topBill.dateLabel || ""
            }
          : null,
        children: leafExpenses.map((exp) => ({
          id: exp.id,
          name: exp.title,
          title: exp.title,
          amountMinor: exp.amountMinor,
          value: exp.amountMinor / 100,
          payerName: exp.payerName,
          isCurrentUserPayer: Boolean(exp.isCurrentUserPayer),
          dateLabel: exp.dateLabel || "",
          pctOfCategory:
            cat.amountMinor > 0 ? Math.round((exp.amountMinor / cat.amountMinor) * 100) : 0,
          pctOfTotal:
            totalSpendMinor > 0 ? Math.round((exp.amountMinor / totalSpendMinor) * 100) : 0,
          colorIndex,
          isAggregate: Boolean(exp.isAggregate)
        }))
      };
    })
  };

  // Group 3B: Top 5 Expenses sorted descending by amount (tie-breaker: most recent date)
  const topExpenses = {
    totalBills: expenseCount,
    items: chronologicalExpenses
      .filter((item) => item.amountMinor > 0)
      .sort((a, b) => {
        if (b.amountMinor !== a.amountMinor) return b.amountMinor - a.amountMinor;
        if (b.ts !== a.ts) return b.ts - a.ts;
        return b.idx - a.idx;
      })
      .slice(0, 5)
      .map((item) => {
        const cat = getCategory(item.catId);
        const colorIndex = categoryColorIndexMap.get(item.catId) ?? -1;
        const colorVar =
          colorIndex >= 0
            ? CHART_COLOR_VARS[colorIndex % CHART_COLOR_VARS.length]
            : "var(--chart-neutral)";
        return {
          id: item.expense?.id || `top-${item.idx}`,
          title: item.expense?.title || "Expense",
          amountMinor: item.amountMinor,
          amount: item.amountMinor / 100,
          pctOfTotal:
            totalSpendMinor > 0 ? Math.round((item.amountMinor / totalSpendMinor) * 100) : 0,
          categoryId: item.catId,
          categoryName: cat.shortLabel,
          categoryFullLabel: cat.label,
          categoryColorIndex: colorIndex,
          colorVar,
          payerName: item.payerName,
          isCurrentUserPayer: Boolean(
            selectedParticipantId && item.payerId === selectedParticipantId
          ),
          dateLabel: item.dateLabel
        };
      })
  };

  // Running Net Balance Timeline (Group 4: Just You profit/loss + Everyone multi-line)
  const allChronEvents = [];
  for (const item of chronologicalExpenses) {
    const exp = item.expense;
    const amt = Math.round(Number(exp?.amountMinor || 0));
    const memberDeltas = new Map();
    if (item.payerId && memberMap.has(item.payerId)) {
      memberDeltas.set(item.payerId, (memberDeltas.get(item.payerId) || 0) + amt);
    }
    for (const [pId, rawShare] of Object.entries(exp?.splitJson || {})) {
      if (!memberMap.has(pId)) continue;
      const share = Math.round(Number(rawShare || 0));
      if (share !== 0) {
        memberDeltas.set(pId, (memberDeltas.get(pId) || 0) - share);
      }
    }
    if (memberDeltas.size === 0) continue;

    allChronEvents.push({
      id: exp?.id || `exp-${item.idx}`,
      ts: item.ts,
      order: 0,
      createdAtMs: item.createdAtMs ?? item.idx,
      seq: item.idx,
      title: exp?.title || "Expense",
      dateLabel: item.dateLabel || "Bill",
      kind: "expense",
      memberDeltas
    });
  }

  safeHistory.forEach((s, idx) => {
    const amt = Math.round(Number(s?.amountMinor || 0));
    if (amt <= 0) return;
    const memberDeltas = new Map();
    if (s?.fromParticipantId && memberMap.has(s.fromParticipantId)) {
      memberDeltas.set(s.fromParticipantId, amt);
    }
    if (s?.toParticipantId && memberMap.has(s.toParticipantId)) {
      memberDeltas.set(s.toParticipantId, -amt);
    }
    if (memberDeltas.size === 0) return;

    const d = parseExpenseDateObj(s?.date || s?.createdAt);
    const ts = d ? d.getTime() : Date.now() + idx;
    const createdAtObj = parseExpenseDateObj(s?.createdAt || s?.date);
    const dateLabel = d
      ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
      : "Settled";
    const fromName = s?.fromName || memberMap.get(s?.fromParticipantId)?.name || "Member";
    const toName = s?.toName || memberMap.get(s?.toParticipantId)?.name || "Member";

    allChronEvents.push({
      id: s?.id || `settle-${idx}`,
      ts,
      order: 1,
      createdAtMs: createdAtObj ? createdAtObj.getTime() : ts,
      seq: idx,
      title: `${fromName} settled -> ${toName}`,
      fromParticipantId: s?.fromParticipantId || "",
      toParticipantId: s?.toParticipantId || "",
      fromName,
      toName,
      dateLabel,
      kind: "settlement",
      memberDeltas
    });
  });

  allChronEvents.sort((a, b) => {
    if (a.ts !== b.ts) return a.ts - b.ts;
    if (a.order !== b.order) return a.order - b.order;
    if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
    return a.seq - b.seq;
  });

  let justYouPoints = [];
  let justYouNetMinor = 0;

  if (selectedParticipantId && memberMap.has(selectedParticipantId)) {
    const userEvents = allChronEvents.filter((ev) => ev.memberDeltas.has(selectedParticipantId));
    if (userEvents.length >= 2) {
      let runningNetMinor = 0;
      const firstTs = userEvents[0].ts;
      justYouPoints = [
        {
          date: new Date(firstTs - 60000),
          label: "Start",
          title: "Opening balance",
          deltaMinor: 0,
          netMinor: 0,
          net: 0,
          kind: "start"
        }
      ];

      let lastTs = firstTs - 60000;
      for (const ev of userEvents) {
        const deltaMinor = ev.memberDeltas.get(selectedParticipantId) || 0;
        runningNetMinor += deltaMinor;
        const pointTs = ev.ts <= lastTs ? lastTs + 60000 : ev.ts;
        lastTs = pointTs;
        let title = ev.title;
        if (ev.kind === "settlement") {
          const isFromMe = ev.fromParticipantId === selectedParticipantId;
          title = `Settlement · ${isFromMe ? ev.toName : ev.fromName}`;
        }
        justYouPoints.push({
          date: new Date(pointTs),
          label: ev.dateLabel || "Event",
          title,
          deltaMinor,
          netMinor: runningNetMinor,
          net: runningNetMinor / 100,
          kind: ev.kind
        });
      }
      justYouNetMinor = runningNetMinor;
    }
  }

  let everyoneRunning = null;
  if (allChronEvents.length >= 2 && participantBreakdown.length > 0) {
    const runningMap = new Map(participantBreakdown.map((m) => [m.id, 0]));
    const peakAbsMap = new Map(participantBreakdown.map((m) => [m.id, 0]));
    const seriesByMember = new Map(participantBreakdown.map((m) => [m.id, [0]]));

    const timelineSteps = [
      {
        id: "start",
        label: "Start",
        title: "Opening balance",
        kind: "start"
      }
    ];

    for (const ev of allChronEvents) {
      timelineSteps.push({
        id: ev.id,
        label: ev.dateLabel || "Event",
        title: ev.title,
        kind: ev.kind
      });
      for (const m of participantBreakdown) {
        const delta = ev.memberDeltas.get(m.id) || 0;
        const nextVal = (runningMap.get(m.id) || 0) + delta;
        runningMap.set(m.id, nextVal);
        const absVal = Math.abs(nextVal);
        if (absVal > (peakAbsMap.get(m.id) || 0)) {
          peakAbsMap.set(m.id, absVal);
        }
        seriesByMember.get(m.id).push(nextVal);
      }
    }

    const sortedMembersForRunning = [...participantBreakdown].sort((a, b) => {
      const peakDiff = (peakAbsMap.get(b.id) || 0) - (peakAbsMap.get(a.id) || 0);
      if (peakDiff !== 0) return peakDiff;
      const finalDiff =
        Math.abs(runningMap.get(b.id) || 0) - Math.abs(runningMap.get(a.id) || 0);
      if (finalDiff !== 0) return finalDiff;
      return (a.name || "").localeCompare(b.name || "", undefined, {
        sensitivity: "base",
        numeric: true
      });
    });

    let selectedMembers = sortedMembersForRunning;
    if (sortedMembersForRunning.length > 6) {
      selectedMembers = sortedMembersForRunning.slice(0, 6);
      if (
        selectedParticipantId &&
        memberMap.has(selectedParticipantId) &&
        !selectedMembers.some((m) => m.id === selectedParticipantId)
      ) {
        const activeBreakdown = sortedMembersForRunning.find(
          (m) => m.id === selectedParticipantId
        );
        if (activeBreakdown) {
          selectedMembers = [...selectedMembers.slice(0, 5), activeBreakdown];
        }
      }
    }

    everyoneRunning = {
      events: timelineSteps,
      totalMemberCount: participantBreakdown.length,
      isCapped: participantBreakdown.length > 6,
      members: selectedMembers.map((m) => {
        const isCurrentUser = Boolean(selectedParticipantId && m.id === selectedParticipantId);
        const colorIndex = personColorIndexMap.get(m.id) ?? -1;
        const valuesMinor = seriesByMember.get(m.id) || [];
        return {
          id: m.id,
          name: m.name,
          displayName: isCurrentUser ? `${m.name} (You)` : m.name,
          isCurrentUser,
          colorIndex,
          colorVar:
            colorIndex >= 0
              ? PERSON_COLOR_VARS[colorIndex % PERSON_COLOR_VARS.length]
              : "var(--chart-neutral)",
          valuesMinor,
          values: valuesMinor.map((v) => v / 100),
          finalNetMinor: runningMap.get(m.id) || 0
        };
      })
    };
  }

  const hasJustYouRunning = justYouPoints.length >= 2;
  const hasEveryoneRunning = Boolean(everyoneRunning && everyoneRunning.events.length >= 3);
  const runningBalance = {
    show: allChronEvents.length >= 2 && (hasJustYouRunning || hasEveryoneRunning),
    hasJustYou: hasJustYouRunning,
    currentNetMinor: justYouNetMinor,
    series: justYouPoints,
    justYou: hasJustYouRunning
      ? {
          currentNetMinor: justYouNetMinor,
          points: justYouPoints
        }
      : null,
    everyone: hasEveryoneRunning ? everyoneRunning : null
  };

  // Top Payers Ring Data (Ring Chart — top 4 payers with Paid > 0)
  const payerRings = participantBreakdown
    .filter((m) => m.paidMinor > 0)
    .slice(0, 4)
    .map((p, idx) => {
      const exactPercent = totalSpendMinor > 0 ? (p.paidMinor / totalSpendMinor) * 100 : 0;
      const percent = totalSpendMinor > 0 ? Math.round(exactPercent) : 0;
      return {
        id: p.id,
        label: p.name,
        displayName: p.id === selectedParticipantId ? `${p.name} (You)` : p.name,
        value: percent,
        exactPercent,
        maxValue: 100,
        amountMinor: p.paidMinor,
        billCount: p.billCount,
        color: CHART_COLOR_VARS[idx % CHART_COLOR_VARS.length]
      };
    });

  // Settlement Progress Gauge + Debt Simplification impact
  const rawDebtCount = Array.from(pairwiseDebts.values()).filter(
    (net) => Math.abs(net) > 5
  ).length;

  const expCreditors = [];
  const expDebtors = [];
  for (const m of memberMap.values()) {
    const net = m.paidMinor - m.consumedMinor;
    if (net > 5) expCreditors.push(net);
    else if (net < -5) expDebtors.push(-net);
  }
  expCreditors.sort((a, b) => b - a);
  expDebtors.sort((a, b) => b - a);
  let initialSimplifiedCount = 0;
  let ci = 0;
  let di = 0;
  while (ci < expCreditors.length && di < expDebtors.length) {
    const transfer = Math.min(expCreditors[ci], expDebtors[di]);
    if (transfer > 5) initialSimplifiedCount += 1;
    expCreditors[ci] -= transfer;
    expDebtors[di] -= transfer;
    if (expCreditors[ci] <= 5) ci += 1;
    if (expDebtors[di] <= 5) di += 1;
  }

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

  const pendingCount = safeSettlements.length;
  const simplifiedCount =
    settledTotalMinor === 0 && pendingCount > 0 ? pendingCount : initialSimplifiedCount;
  const showSimplification =
    pendingCount > 0 && rawDebtCount > simplifiedCount && simplifiedCount > 0;

  const settlementProgress = {
    settledTotalMinor,
    remainingTotalMinor,
    totalObligationMinor,
    progressPercent,
    isAllSettled: remainingTotalMinor === 0 && expenseCount > 0,
    pendingCount,
    completedCount: safeHistory.length,
    rawDebtCount,
    simplifiedCount,
    showSimplification
  };

  // Spending Timeline (>= 2 distinct dates)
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
    day.date = new Date(day.localMidTs);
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

  // Group 4A: Spend Over Time (>= 2 distinct dates)
  const spendOverTime =
    sortedDays.length >= 2
      ? {
          show: true,
          daySpan,
          peakDateKey: peakDay?.dateKey || "",
          totalMinor: runningTotalMinor,
          days: daysWithPeak.map((day) => ({
            dateKey: day.dateKey,
            label: day.label,
            dailyMinor: day.dailyMinor,
            cumulativeMinor: day.cumulativeMinor,
            dailyAmount: day.dailyDisplay,
            cumulativeAmount: day.cumulativeDisplay,
            billCount: day.billCount,
            topBillTitle: day.topBillTitle || "",
            topBillMinor: day.topBillMinor > 0 ? day.topBillMinor : 0,
            isPeak: day.isPeak
          }))
        }
      : null;

  // Group 4C: Calendar Heatmap (strictly gated to trips spanning >= 14 days)
  let calendarHeatmap = null;
  if (sortedDays.length >= 2 && daySpan >= 14) {
    const dayByKey = new Map(sortedDays.map((d) => [d.dateKey, d]));
    const firstDayDate = new Date(sortedDays[0].localMidTs);
    const lastDayDate = new Date(sortedDays[sortedDays.length - 1].localMidTs);
    const entries = [];
    let maxDailyMinor = 0;

    const cursor = new Date(
      firstDayDate.getFullYear(),
      firstDayDate.getMonth(),
      firstDayDate.getDate()
    );
    const endTs = lastDayDate.getTime();
    while (cursor.getTime() <= endTs) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      const dayNum = String(cursor.getDate()).padStart(2, "0");
      const key = `${y}-${m}-${dayNum}`;
      const match = dayByKey.get(key);
      const dailyMinor = match ? match.dailyMinor : 0;
      const billCount = match ? match.billCount : 0;
      if (dailyMinor > maxDailyMinor) maxDailyMinor = dailyMinor;
      entries.push({
        dateKey: key,
        label:
          match?.label ||
          cursor.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        dailyMinor,
        dailyAmount: dailyMinor / 100,
        billCount,
        topBillTitle: match?.topBillTitle || ""
      });
      cursor.setDate(cursor.getDate() + 1);
    }

    calendarHeatmap = {
      show: true,
      spanDays: daySpan,
      minDate: sortedDays[0].dateKey,
      maxDate: sortedDays[sortedDays.length - 1].dateKey,
      maxDailyMinor,
      maxDailyAmount: maxDailyMinor / 100,
      entries
    };
  }

  // Trip Highlights & Superlatives (auto-hide Peak Day if <2 dates, Budget King if equal within tolerance)
  let banker = null;
  if (expenseCount > 0 && participantBreakdown.length > 0) {
    const byBills = [...participantBreakdown].sort((a, b) => {
      if (b.billCount !== a.billCount) return b.billCount - a.billCount;
      return b.paidMinor - a.paidMinor;
    });
    banker = {
      id: byBills[0].id,
      name: byBills[0].name,
      isYou: Boolean(selectedParticipantId && byBills[0].id === selectedParticipantId),
      billCount: byBills[0].billCount,
      totalBills: expenseCount,
      paidMinor: byBills[0].paidMinor
    };
  }

  const nonZeroConsumers = participantBreakdown
    .filter((m) => m.consumedMinor > 0)
    .sort((a, b) => a.consumedMinor - b.consumedMinor);

  const isAllEqualTrip = expenseCount > 0 && splitCounts.equal === expenseCount;
  const equalToleranceMinor = isAllEqualTrip ? Math.max(5, expenseCount) : 5;

  let budgetKing = null;
  if (nonZeroConsumers.length >= 2) {
    const minConsumed = nonZeroConsumers[0].consumedMinor;
    const maxConsumed = nonZeroConsumers[nonZeroConsumers.length - 1].consumedMinor;
    if (maxConsumed - minConsumed > equalToleranceMinor) {
      const lowest = nonZeroConsumers[0];
      const belowAvgPercent =
        rawAvgMinor > 0
          ? Math.max(0, Math.round(((rawAvgMinor - lowest.consumedMinor) / rawAvgMinor) * 100))
          : 0;
      budgetKing = {
        id: lowest.id,
        name: lowest.name,
        isYou: Boolean(selectedParticipantId && lowest.id === selectedParticipantId),
        consumedMinor: lowest.consumedMinor,
        belowAvgPercent
      };
    }
  }

  const peakDayHighlight =
    sortedDays.length >= 2 && peakDay
      ? {
          dateKey: peakDay.dateKey,
          label: peakDay.label,
          amountMinor: peakDay.dailyMinor,
          billCount: peakDay.billCount
        }
      : null;

  const superlatives = {
    banker,
    biggestSplurge: largestExpense
      ? {
          ...largestExpense,
          payerName:
            largestExpense.payerName ||
            memberMap.get(largestExpense.paidByParticipantId)?.name ||
            "Member",
          isPayerYou: Boolean(
            selectedParticipantId &&
              largestExpense.paidByParticipantId === selectedParticipantId
          )
        }
      : null,
    budgetKing
  };

  const tripHighlights = {
    biggestExpense: superlatives.biggestSplurge,
    peakDay: peakDayHighlight,
    banker,
    budgetKing
  };

  // Group 3C: Per-Category Delta (You - Group Avg, sorted desc by delta, >= 3 categories & >₹0.50 spread)
  const topConsumer =
    [...participantBreakdown].sort((a, b) => b.consumedMinor - a.consumedMinor)[0] || null;
  const dnaSubject = activeMember || (topConsumer ? memberMap.get(topConsumer.id) : null);

  let dnaSourceCategories = rawCategories;
  if (rawCategories.length > 6) {
    const headCats = rawCategories.slice(0, 5);
    const tailCats = rawCategories.slice(5);
    dnaSourceCategories = [
      ...headCats,
      {
        id: "other_dna",
        label: "Other",
        shortLabel: "Other",
        amountMinor: tailCats.reduce((sum, c) => sum + c.amountMinor, 0),
        tailIds: tailCats.map((c) => c.id)
      }
    ];
  }

  const dnaRawAxes = dnaSourceCategories.map((cat) => {
    const groupAvgMinor = participantCount > 0 ? Math.round(cat.amountMinor / participantCount) : 0;
    let personalMinor = 0;
    if (dnaSubject) {
      if (cat.tailIds) {
        personalMinor = cat.tailIds.reduce(
          (sum, tid) => sum + (dnaSubject.consumedByCat.get(tid) || 0),
          0
        );
      } else {
        personalMinor = dnaSubject.consumedByCat.get(cat.id) || 0;
      }
    }
    const deltaMinor = personalMinor - groupAvgMinor;
    return {
      id: cat.id,
      label: cat.label,
      shortLabel: cat.shortLabel,
      catAmountMinor: cat.amountMinor,
      groupAvgMinor,
      personalMinor,
      deltaMinor,
      groupAvg: groupAvgMinor / 100,
      yourShare: personalMinor / 100,
      delta: deltaMinor / 100
    };
  });

  const sortedDeltaAxes = [...dnaRawAxes].sort((a, b) => {
    if (b.deltaMinor !== a.deltaMinor) return b.deltaMinor - a.deltaMinor;
    if (b.catAmountMinor !== a.catAmountMinor) return b.catAmountMinor - a.catAmountMinor;
    return (a.shortLabel || "").localeCompare(b.shortLabel || "", undefined, {
      sensitivity: "base"
    });
  });

  const hasMeaningfulDelta = sortedDeltaAxes.some((a) => Math.abs(a.deltaMinor) > 50);

  const spendingDna = {
    show: rawCategories.length >= 3 && hasMeaningfulDelta,
    isPersonal: Boolean(activeMember),
    compareName: activeMember ? "You" : dnaSubject?.name || "Top Member",
    axes: sortedDeltaAxes
  };

  // Expense Size Distribution & Split Style (Hamilton 100% rounded percentages)
  const billSizes = {
    buckets: billSizeBuckets
  };
  const bracketTripPcts = allocateRoundedPercents(billSizeBuckets.map((b) => b.totalMinor));
  const bracketBillPcts = allocateRoundedPercents(billSizeBuckets.map((b) => b.count));

  const expenseSizes = {
    totalBills: expenseCount,
    totalSpendMinor,
    brackets: billSizeBuckets.map((b, idx) => ({
      id: b.id,
      count: b.count,
      totalMinor: b.totalMinor,
      totalAmount: b.totalMinor / 100,
      pctOfTrip: bracketTripPcts[idx] ?? 0,
      pctOfBills: bracketBillPcts[idx] ?? 0
    }))
  };

  // Split Style Breakdown (only non-zero modes, mixed modes trigger inline footer)
  const rawSplitDefs = [
    { id: "equal", label: "Equal", count: splitCounts.equal, colorVar: "var(--chart-1)" },
    { id: "exact", label: "Exact", count: splitCounts.exact, colorVar: "var(--chart-2)" },
    { id: "percent", label: "Percent", count: splitCounts.percent, colorVar: "var(--chart-3)" }
  ].filter((item) => item.count > 0);
  const splitPercents = allocateRoundedPercents(rawSplitDefs.map((item) => item.count));
  const nonZeroSplitItems = rawSplitDefs.map((item, idx) => ({
    ...item,
    percent: splitPercents[idx] ?? 0
  }));

  const splitStyles = {
    total: expenseCount,
    hasMixedModes: nonZeroSplitItems.length > 1,
    items: nonZeroSplitItems
  };
  const splitStyle = {
    total: expenseCount,
    hasMixedSplitModes: nonZeroSplitItems.length > 1,
    items: nonZeroSplitItems
  };

  // Group 5 helpers: stable People labels & colors across Sankey, Debt Web, Matrix
  const memberDisplayById = new Map();
  const usedNodeNames = new Set();
  for (const m of participantBreakdown) {
    const isYou = Boolean(selectedParticipantId && m.id === selectedParticipantId);
    const baseLabel = isYou ? `${m.name} (You)` : m.name;
    let uniqueLabel = baseLabel;
    let suffix = 2;
    while (usedNodeNames.has(uniqueLabel)) {
      uniqueLabel = `${baseLabel} #${suffix}`;
      suffix += 1;
    }
    usedNodeNames.add(uniqueLabel);
    const colorIndex = personColorIndexMap.get(m.id) ?? -1;
    memberDisplayById.set(m.id, {
      id: m.id,
      name: m.name,
      displayName: uniqueLabel,
      isCurrentUser: isYou,
      colorIndex,
      colorVar:
        colorIndex >= 0
          ? PERSON_COLOR_VARS[colorIndex % PERSON_COLOR_VARS.length]
          : "var(--chart-neutral)"
    });
  }

  // Group 5A: Settlement Flow (Sankey — Pending Simplified Transfers)
  const validPendingTransfers = safeSettlements
    .map((s) => {
      const fromId = s?.fromParticipantId || s?.fromId || "";
      const toId = s?.toParticipantId || s?.toId || "";
      const amountMinor = Math.round(Number(s?.amountMinor || 0));
      return { fromId, toId, amountMinor };
    })
    .filter((t) => t.amountMinor > 0 && t.fromId && t.toId && t.fromId !== t.toId);

  let settlementFlow = null;
  if (validPendingTransfers.length > 0) {
    const debtorTotals = new Map();
    const creditorTotals = new Map();
    let totalTransferMinor = 0;

    for (const t of validPendingTransfers) {
      totalTransferMinor += t.amountMinor;
      debtorTotals.set(t.fromId, (debtorTotals.get(t.fromId) || 0) + t.amountMinor);
      creditorTotals.set(t.toId, (creditorTotals.get(t.toId) || 0) + t.amountMinor);
    }

    const debtorNodes = Array.from(debtorTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([id, totalMinor]) => {
        const meta = memberDisplayById.get(id) || {
          id,
          name: "Member",
          displayName: "Member",
          isCurrentUser: false,
          colorIndex: -1,
          colorVar: "var(--chart-neutral)"
        };
        return {
          ...meta,
          side: "debtor",
          nodeName: meta.displayName,
          totalMinor,
          totalAmount: totalMinor / 100
        };
      });

    const creditorNodes = Array.from(creditorTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([id, totalMinor]) => {
        const meta = memberDisplayById.get(id) || {
          id,
          name: "Member",
          displayName: "Member",
          isCurrentUser: false,
          colorIndex: -1,
          colorVar: "var(--chart-neutral)"
        };
        return {
          ...meta,
          side: "creditor",
          nodeName: meta.displayName,
          totalMinor,
          totalAmount: totalMinor / 100
        };
      });

    const debtorNodeById = new Map(debtorNodes.map((n) => [n.id, n]));
    const creditorNodeById = new Map(creditorNodes.map((n) => [n.id, n]));

    const links = validPendingTransfers
      .slice()
      .sort((a, b) => b.amountMinor - a.amountMinor)
      .map((t) => {
        const fromNode = debtorNodeById.get(t.fromId);
        const toNode = creditorNodeById.get(t.toId);
        return {
          fromId: t.fromId,
          toId: t.toId,
          source: fromNode?.nodeName || t.fromId,
          target: toNode?.nodeName || t.toId,
          fromDisplayName: fromNode?.displayName || "Member",
          toDisplayName: toNode?.displayName || "Member",
          amountMinor: t.amountMinor,
          value: t.amountMinor / 100
        };
      });

    settlementFlow = {
      show: true,
      transferCount: links.length,
      totalTransferMinor,
      nodes: [...debtorNodes, ...creditorNodes],
      links
    };
  }

  // Group 5B: Debt Web (Raw Pairwise Expense Debts vs Simplified Transfers)
  const rawPairLinks = [];
  for (const [pairKey, netSigned] of pairwiseDebts.entries()) {
    if (Math.abs(netSigned) <= 5) continue;
    const [idA, idB] = pairKey.split("|");
    const fromId = netSigned > 0 ? idA : idB;
    const toId = netSigned > 0 ? idB : idA;
    const amountMinor = Math.abs(netSigned);
    const fromMeta = memberDisplayById.get(fromId);
    const toMeta = memberDisplayById.get(toId);
    if (!fromMeta || !toMeta) continue;
    rawPairLinks.push({
      fromId,
      toId,
      source: fromMeta.displayName,
      target: toMeta.displayName,
      fromDisplayName: fromMeta.displayName,
      toDisplayName: toMeta.displayName,
      amountMinor,
      value: amountMinor / 100
    });
  }
  rawPairLinks.sort((a, b) => b.amountMinor - a.amountMinor);

  let simplifiedWebLinks = [];
  if (validPendingTransfers.length > 0 || settledTotalMinor > 0) {
    simplifiedWebLinks = validPendingTransfers
      .map((t) => {
        const fromMeta = memberDisplayById.get(t.fromId);
        const toMeta = memberDisplayById.get(t.toId);
        if (!fromMeta || !toMeta) return null;
        return {
          fromId: t.fromId,
          toId: t.toId,
          source: fromMeta.displayName,
          target: toMeta.displayName,
          fromDisplayName: fromMeta.displayName,
          toDisplayName: toMeta.displayName,
          amountMinor: t.amountMinor,
          value: t.amountMinor / 100
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.amountMinor - a.amountMinor);
  } else if (rawPairLinks.length > 0) {
    const greedyCreditors = [];
    const greedyDebtors = [];
    for (const m of memberMap.values()) {
      const net = m.paidMinor - m.consumedMinor;
      if (net > 5) greedyCreditors.push({ id: m.id, rem: net });
      else if (net < -5) greedyDebtors.push({ id: m.id, rem: -net });
    }
    greedyCreditors.sort((a, b) => b.rem - a.rem);
    greedyDebtors.sort((a, b) => b.rem - a.rem);
    let gi = 0;
    let di2 = 0;
    while (gi < greedyCreditors.length && di2 < greedyDebtors.length) {
      const transfer = Math.min(greedyCreditors[gi].rem, greedyDebtors[di2].rem);
      if (transfer > 5) {
        const fromMeta = memberDisplayById.get(greedyDebtors[di2].id);
        const toMeta = memberDisplayById.get(greedyCreditors[gi].id);
        if (fromMeta && toMeta) {
          simplifiedWebLinks.push({
            fromId: fromMeta.id,
            toId: toMeta.id,
            source: fromMeta.displayName,
            target: toMeta.displayName,
            fromDisplayName: fromMeta.displayName,
            toDisplayName: toMeta.displayName,
            amountMinor: transfer,
            value: transfer / 100
          });
        }
      }
      greedyCreditors[gi].rem -= transfer;
      greedyDebtors[di2].rem -= transfer;
      if (greedyCreditors[gi].rem <= 5) gi += 1;
      if (greedyDebtors[di2].rem <= 5) di2 += 1;
    }
    simplifiedWebLinks.sort((a, b) => b.amountMinor - a.amountMinor);
  }

  let debtWeb = null;
  if (participantCount >= 3 && rawPairLinks.length > 0) {
    const webNodes = participantBreakdown.map((m) => {
      const meta = memberDisplayById.get(m.id);
      return {
        ...meta
      };
    });
    debtWeb = {
      show: true,
      nodes: webNodes,
      raw: rawPairLinks,
      simplified: simplifiedWebLinks,
      rawCount: rawPairLinks.length,
      simplifiedCount: simplifiedWebLinks.length
    };
  }

  // Group 5C: Member x Category Consumption Heatmap Matrix
  let memberCategoryMatrix = null;
  if (rawCategories.length >= 2 && participantBreakdown.length >= 2) {
    const sortedConsumers = [...participantBreakdown].sort((a, b) => {
      if (b.consumedMinor !== a.consumedMinor) return b.consumedMinor - a.consumedMinor;
      return (a.name || "").localeCompare(b.name || "", undefined, {
        sensitivity: "base",
        numeric: true
      });
    });

    const isUniformAcrossAllCategories = rawCategories.every((cat) => {
      const shares = sortedConsumers.map(
        (m) => memberMap.get(m.id)?.consumedByCat.get(cat.id) || 0
      );
      const maxShare = Math.max(...shares);
      const minShare = Math.min(...shares);
      return maxShare - minShare <= 50;
    });

    if (!isUniformAcrossAllCategories) {
      const matrixCols = rawCategories.map((cat) => ({
        id: cat.id,
        label: cat.shortLabel,
        fullLabel: cat.label,
        totalMinor: cat.amountMinor
      }));

      const matrixRows = sortedConsumers.map((m) => {
        const meta = memberDisplayById.get(m.id);
        return {
          id: m.id,
          name: m.name,
          displayName: meta?.displayName || m.name,
          isCurrentUser: Boolean(meta?.isCurrentUser),
          consumedMinor: m.consumedMinor
        };
      });

      const cells = [];
      let maxCellMinor = 0;
      matrixRows.forEach((rowMember, rowIndex) => {
        const memberEntry = memberMap.get(rowMember.id);
        matrixCols.forEach((colCat, colIndex) => {
          const amountMinor = memberEntry?.consumedByCat.get(colCat.id) || 0;
          if (amountMinor > maxCellMinor) maxCellMinor = amountMinor;
          const pctOfMemberTotal =
            rowMember.consumedMinor > 0
              ? Math.round((amountMinor / rowMember.consumedMinor) * 100)
              : 0;
          cells.push({
            colIndex,
            rowIndex,
            memberId: rowMember.id,
            memberName: rowMember.name,
            memberDisplayName: rowMember.displayName,
            isCurrentUser: rowMember.isCurrentUser,
            categoryId: colCat.id,
            categoryName: colCat.label,
            amountMinor,
            amountDisplay: amountMinor / 100,
            pctOfMemberTotal
          });
        });
      });

      if (maxCellMinor > 0) {
        memberCategoryMatrix = {
          show: true,
          columns: matrixCols,
          rows: matrixRows,
          cells,
          maxCellMinor,
          maxCellAmount: maxCellMinor / 100
        };
      }
    }
  }

  return {
    expenseCount,
    participantCount,
    totalSpendMinor,
    avgPerPersonMinor,
    avgBillMinor,
    personal,
    topPayer: participantBreakdown[0] || null,
    largestExpense,
    heroSparklines,
    categories,
    sunburstData,
    categoryTreemap,
    topExpenses,
    runningBalance,
    spendOverTime,
    calendarHeatmap,
    payerRings,
    participantBreakdown,
    paidVsConsumed,
    whoCarriedIt,
    settlementProgress,
    timeline,
    superlatives,
    tripHighlights,
    spendingDna,
    billSizes,
    expenseSizes,
    splitStyles,
    splitStyle,
    settlementFlow,
    debtWeb,
    memberCategoryMatrix
  };
}
