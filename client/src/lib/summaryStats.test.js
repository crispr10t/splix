import test from "node:test";
import assert from "node:assert/strict";
import {
  allocateRoundedPercents,
  classifySplitMode,
  computeSummaryStats,
  formatWholeCompactMoney
} from "./summaryStats.js";

test("zero-expense group returns clean zeroed metrics and 100% settled progress", () => {
  const stats = computeSummaryStats({
    expenses: [],
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Tanmay" }
    ],
    settlements: [],
    settlementHistory: [],
    selectedParticipantId: "p1"
  });

  assert.equal(stats.expenseCount, 0);
  assert.equal(stats.participantCount, 2);
  assert.equal(stats.totalSpendMinor, 0);
  assert.equal(stats.avgPerPersonMinor, 0);
  assert.deepEqual(stats.categories, []);
  assert.equal(stats.heroSparklines.show, false);
  assert.equal(stats.runningBalance, null);
  assert.deepEqual(stats.payerRings, []);
  assert.equal(stats.personal.yourShareMinor, 0);
  assert.equal(stats.personal.youPaidMinor, 0);
  assert.equal(stats.personal.deltaLabel, "On avg");
  assert.equal(stats.settlementProgress.progressPercent, 100);
  assert.equal(stats.settlementProgress.isAllSettled, false);
  assert.equal(stats.timeline.show, false);
  assert.equal(stats.spendingDna.show, false);
  assert.equal(stats.splitStyles.hasMixedModes, false);
});

test("sparse single-day equal trip hides Budget King, Timeline, DNA, and mixed Split Style", () => {
  const expenses = [
    {
      id: "e1",
      title: "Hotel",
      amountMinor: 532100,
      paidByParticipantId: "p1",
      category: "stay",
      date: "2026-11-30",
      splitJson: { p1: 177367, p2: 177367, p3: 177366 }
    },
    {
      id: "e2",
      title: "Dinner",
      amountMinor: 164500,
      paidByParticipantId: "p2",
      category: "food",
      date: "2026-11-30",
      splitJson: { p1: 54834, p2: 54833, p3: 54833 }
    }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Ayush" },
      { id: "p2", name: "Piyush" },
      { id: "p3", name: "Tanmay" }
    ],
    selectedParticipantId: "p2"
  });

  assert.equal(stats.heroSparklines.show, true);
  assert.equal(stats.heroSparklines.tripSpend.length, 2);
  assert.equal(stats.sunburstData.children.length, 2);
  // Single-day group with <= 4 events hides runningBalance
  assert.equal(stats.runningBalance, null);
  assert.equal(stats.topExpenses, null);
  assert.equal(stats.payerRings.length, 2);
  assert.equal(stats.timeline.show, false);
  assert.equal(stats.spendingDna.show, false);
  assert.equal(stats.superlatives.budgetKing, null);
  assert.equal(stats.personal.deltaLabel, "On avg");
  assert.equal(stats.splitStyles.hasMixedModes, false);
  assert.equal(stats.splitStyles.items.length, 1);
});

test("sunburst groups > 8 expenses inside one category into top 7 + Other leaf", () => {
  const expenses = Array.from({ length: 10 }, (_, i) => ({
    id: `e-${i}`,
    title: `Meal ${i + 1}`,
    amountMinor: (i + 1) * 10000,
    paidByParticipantId: "p1",
    category: "food",
    splitJson: { p1: (i + 1) * 10000 }
  }));

  const stats = computeSummaryStats({
    expenses,
    participants: [{ id: "p1", name: "Piyush" }],
    selectedParticipantId: "p1"
  });

  const foodBranch = stats.sunburstData.children[0];
  assert.equal(foodBranch.children.length, 8);
  assert.equal(foodBranch.children[7].name, "Other (3 bills)");
  assert.equal(foodBranch.children[7].amountMinor, 10000 + 20000 + 30000);
});

test("6+ categories collapse tail slices into a 5th Other bucket using --chart-1..5", () => {
  const expenses = [
    { id: "1", amountMinor: 50000, paidByParticipantId: "p1", category: "food", splitJson: { p1: 50000 } },
    { id: "2", amountMinor: 40000, paidByParticipantId: "p1", category: "stay", splitJson: { p1: 40000 } },
    { id: "3", amountMinor: 30000, paidByParticipantId: "p1", category: "transport", splitJson: { p1: 30000 } },
    { id: "4", amountMinor: 20000, paidByParticipantId: "p1", category: "groceries", splitJson: { p1: 20000 } },
    { id: "5", amountMinor: 10000, paidByParticipantId: "p1", category: "utilities", splitJson: { p1: 10000 } },
    { id: "6", amountMinor: 5000, paidByParticipantId: "p1", category: "entertainment", splitJson: { p1: 5000 } },
    { id: "7", amountMinor: 5000, paidByParticipantId: "p1", category: "general", splitJson: { p1: 5000 } }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants: [{ id: "p1", name: "Piyush" }],
    selectedParticipantId: "p1"
  });

  assert.equal(stats.categories.length, 5);
  assert.equal(stats.categories[4].id, "other_grouped");
  assert.equal(stats.categories[4].label, "Other");
  assert.equal(stats.categories[4].amountMinor, 20000);
  assert.deepEqual(
    stats.categories.map((c) => c.colorVar),
    ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"]
  );
  // Single participant => delta === 0 everywhere => Spending Delta Bars auto-hide cleanly
  assert.equal(stats.spendingDna.show, false);
  assert.equal(stats.spendingDna.axes.length, 6);
});

test("runningBalance tracks expenses and settlements across zero crossing accurately", () => {
  const expenses = [
    {
      id: "e1",
      title: "Beach Villa",
      amountMinor: 1618100,
      paidByParticipantId: "p1",
      category: "stay",
      date: "2026-11-07",
      splitJson: { p1: 539400, p2: 539400, p3: 539300 }
    },
    {
      id: "e2",
      title: "Cab",
      amountMinor: 100000,
      paidByParticipantId: "p2",
      category: "transport",
      date: "2026-11-08",
      splitJson: { p1: 50000, p2: 50000 }
    }
  ];

  const settlementHistory = [
    {
      id: "s1",
      fromParticipantId: "p2",
      toParticipantId: "p1",
      toName: "Piyush",
      fromName: "Tanmay",
      amountMinor: 589400,
      date: "2026-11-09"
    }
  ];

  // For Piyush (p1): +10,787.00 -> -500.00 -> -5,894.00 => +4,393.00
  const p1Stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Tanmay" },
      { id: "p3", name: "Ayush" }
    ],
    settlementHistory,
    selectedParticipantId: "p1"
  });

  assert.equal(p1Stats.runningBalance.show, true);
  assert.equal(p1Stats.runningBalance.series.length, 4); // Start + 2 expenses + 1 settlement
  assert.equal(p1Stats.runningBalance.currentNetMinor, 439300);

  // View mode (no selectedParticipantId) hides Just You while keeping Everyone mode enabled
  const viewStats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Tanmay" },
      { id: "p3", name: "Ayush" }
    ],
    settlementHistory
  });
  assert.equal(viewStats.runningBalance.show, true);
  assert.equal(viewStats.runningBalance.hasJustYou, false);
  assert.equal(viewStats.runningBalance.series.length, 0);
  assert.equal(viewStats.runningBalance.everyone.members.length, 3);
});

test("rich multi-date, mixed-split trip enables Timeline, DNA, Budget King, and mixed split footer", () => {
  const expenses = [
    {
      id: "e1",
      title: "Villa Stay",
      amountMinor: 600000,
      paidByParticipantId: "p1",
      category: "stay",
      date: "2026-11-11",
      splitJson: { p1: 200000, p2: 200000, p3: 200000 }
    },
    {
      id: "e2",
      title: "Scooter Rental",
      amountMinor: 90000,
      paidByParticipantId: "p2",
      category: "transport",
      date: "2026-11-12",
      splitJson: { p1: 30000, p2: 30000, p3: 30000 }
    },
    {
      id: "e3",
      title: "Beach Shack",
      amountMinor: 123400,
      paidByParticipantId: "p2",
      category: "food",
      date: "2026-11-14",
      splitJson: { p1: 37020, p2: 86380 } // 30% / 70%
    },
    {
      id: "e4",
      title: "Water",
      amountMinor: 15000,
      paidByParticipantId: "p3",
      category: "groceries",
      date: "2026-11-14",
      splitJson: { p1: 3333, p2: 6667, p3: 5000 } // Exact
    }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Ayush" },
      { id: "p2", name: "Piyush" },
      { id: "p3", name: "Tanmay" }
    ],
    selectedParticipantId: "p2"
  });

  assert.equal(stats.timeline.show, true);
  assert.equal(stats.timeline.days.length, 3);
  assert.equal(stats.spendingDna.show, true);
  assert.equal(stats.superlatives.budgetKing.name, "Tanmay");
  assert.equal(stats.splitStyles.hasMixedModes, true);
  assert.equal(stats.splitStyles.items.length, 3);
  assert.equal(classifySplitMode(expenses[0]), "equal");
  assert.equal(classifySplitMode(expenses[2]), "percent");
  assert.equal(classifySplitMode(expenses[3]), "exact");
  assert.equal(stats.tripHighlights.biggestExpense.title, "Villa Stay");
  assert.equal(stats.tripHighlights.peakDay.label, "11 Nov");
  assert.equal(stats.tripHighlights.peakDay.billCount, 1);
  assert.equal(stats.tripHighlights.banker.name, "Piyush");
  assert.equal(stats.tripHighlights.banker.isYou, true);
  assert.equal(stats.tripHighlights.banker.billCount, 2);
  assert.equal(stats.tripHighlights.budgetKing.name, "Tanmay");
});

test("equal-split 1-paisa remainder drift across multiple bills stays On avg and hides Budget King", () => {
  const expenses = Array.from({ length: 6 }, (_, i) => ({
    id: `eq-${i}`,
    title: `Split ${i + 1}`,
    amountMinor: 10000,
    paidByParticipantId: i % 2 === 0 ? "p1" : "p2",
    category: "food",
    date: "2026-11-30",
    splitJson: { p1: 3334, p2: 3333, p3: 3333 }
  }));

  const stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Ayush" },
      { id: "p2", name: "Piyush" },
      { id: "p3", name: "Tanmay" }
    ],
    selectedParticipantId: "p1"
  });

  assert.equal(stats.personal.deltaLabel, "On avg");
  assert.equal(stats.tripHighlights.budgetKing, null);
  assert.equal(stats.tripHighlights.peakDay, null);
});

test("settlementProgress computes simplification impact when pairwise debts > simplified transfers", () => {
  const expenses = [
    {
      id: "e1",
      title: "Stay",
      amountMinor: 300000,
      paidByParticipantId: "p1",
      category: "stay",
      splitJson: { p1: 100000, p2: 100000, p3: 100000 }
    },
    {
      id: "e2",
      title: "Cabs",
      amountMinor: 150000,
      paidByParticipantId: "p2",
      category: "transport",
      splitJson: { p1: 50000, p2: 50000, p3: 50000 }
    },
    {
      id: "e3",
      title: "Snacks",
      amountMinor: 30000,
      paidByParticipantId: "p3",
      category: "food",
      splitJson: { p1: 10000, p2: 10000, p3: 10000 }
    }
  ];

  // Raw pairwise debts: 3 pairs; net balances resolve to 2 transfers (p2->p1, p3->p1)
  const pendingSettlements = [
    { fromParticipantId: "p2", toParticipantId: "p1", amountMinor: 10000 },
    { fromParticipantId: "p3", toParticipantId: "p1", amountMinor: 130000 }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Ayush" },
      { id: "p2", name: "Piyush" },
      { id: "p3", name: "Tanmay" }
    ],
    settlements: pendingSettlements,
    settlementHistory: [],
    selectedParticipantId: "p1"
  });

  assert.equal(stats.settlementProgress.progressPercent, 0);
  assert.equal(stats.settlementProgress.pendingCount, 2);
  assert.equal(stats.settlementProgress.rawDebtCount, 3);
  assert.equal(stats.settlementProgress.simplifiedCount, 2);
  assert.equal(stats.settlementProgress.showSimplification, true);
});

test("Group 2 paidVsConsumed sorts by netGap desc with zero-paid member at bottom and whoCarriedIt keeps fixed colors across Amount vs Bills", () => {
  const expenses = [
    {
      id: "e1",
      title: "Villa",
      amountMinor: 1680000,
      paidByParticipantId: "p1",
      category: "stay",
      splitJson: { p1: 560000, p2: 560000, p3: 560000 }
    },
    {
      id: "e2",
      title: "Chai",
      amountMinor: 18000,
      paidByParticipantId: "p2",
      category: "food",
      splitJson: { p1: 6000, p2: 6000, p3: 6000 }
    },
    {
      id: "e3",
      title: "Toll",
      amountMinor: 12000,
      paidByParticipantId: "p2",
      category: "transport",
      splitJson: { p1: 4000, p2: 4000, p3: 4000 }
    }
  ];

  // p1 (Piyush): paid 16800, shared 5700 -> netGap +11100 (1 bill)
  // p2 (Tanmay): paid 300, shared 5700 -> netGap -5400 (2 bills)
  // p3 (Meera): paid 0, shared 5700 -> netGap -5700 (0 bills)
  const stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Tanmay" },
      { id: "p3", name: "Meera" }
    ],
    selectedParticipantId: "p1"
  });

  assert.deepEqual(
    stats.paidVsConsumed.map((r) => r.name),
    ["Piyush", "Tanmay", "Meera"]
  );
  assert.equal(stats.paidVsConsumed[0].isCurrentUser, true);
  assert.equal(stats.paidVsConsumed[0].displayName, "Piyush (You)");
  assert.equal(stats.paidVsConsumed[2].paidMinor, 0);
  assert.equal(stats.paidVsConsumed[2].netGapMinor, -570000);

  // Fixed per-person colors: Piyush is 1st by Amount (--chart-1), Tanmay is 2nd (--chart-2)
  assert.equal(stats.whoCarriedIt.payersCount, 2);
  assert.equal(stats.whoCarriedIt.totalMembersCount, 3);
  assert.equal(stats.whoCarriedIt.amount[0].name, "Piyush");
  assert.equal(stats.whoCarriedIt.amount[0].colorIndex, 0);
  assert.equal(stats.whoCarriedIt.amount[1].name, "Tanmay");
  assert.equal(stats.whoCarriedIt.amount[1].colorIndex, 1);

  // In Bills mode, Tanmay leads with 2 bills AND keeps his fixed colorIndex 1 (--chart-2)
  assert.equal(stats.whoCarriedIt.bills[0].name, "Tanmay");
  assert.equal(stats.whoCarriedIt.bills[0].billsPaid, 2);
  assert.equal(stats.whoCarriedIt.bills[0].colorIndex, 1);
  assert.equal(stats.whoCarriedIt.bills[1].name, "Piyush");
  assert.equal(stats.whoCarriedIt.bills[1].colorIndex, 0);
});

test("whoCarriedIt aggregates 7+ payers into top 5 + Others and assigns --chart-neutral to Others", () => {
  const participants = Array.from({ length: 8 }, (_, i) => ({
    id: `m${i + 1}`,
    name: `Member ${i + 1}`
  }));
  const expenses = Array.from({ length: 7 }, (_, i) => ({
    id: `e${i + 1}`,
    title: `Bill ${i + 1}`,
    amountMinor: (10 - i) * 10000,
    paidByParticipantId: `m${i + 1}`,
    category: "general",
    splitJson: { m1: 10000, m2: 10000 }
  }));

  const stats = computeSummaryStats({ expenses, participants, selectedParticipantId: "m1" });

  assert.equal(stats.whoCarriedIt.payersCount, 7);
  assert.equal(stats.whoCarriedIt.totalMembersCount, 8);
  assert.equal(stats.whoCarriedIt.amount.length, 6);
  assert.equal(stats.whoCarriedIt.amount[5].name, "Others");
  assert.equal(stats.whoCarriedIt.amount[5].colorVar, "var(--chart-neutral)");
  assert.equal(stats.whoCarriedIt.amount[5].paidMinor, 50000 + 40000);
});

test("Group 3 categoryTreemap and topExpenses share category colors and cap >10 category children", () => {
  const expenses = [
    ...Array.from({ length: 12 }, (_, i) => ({
      id: `food-${i}`,
      title: `Meal ${i + 1}`,
      amountMinor: (i + 1) * 5000,
      paidByParticipantId: "p1",
      category: "food",
      date: "2026-11-12",
      splitJson: { p1: (i + 1) * 2500, p2: (i + 1) * 2500 }
    })),
    {
      id: "stay-1",
      title: "Villa Stay",
      amountMinor: 1680000,
      paidByParticipantId: "p2",
      category: "stay",
      date: "2026-11-12",
      splitJson: { p1: 840000, p2: 840000 }
    },
    {
      id: "act-1",
      title: "Rafting",
      amountMinor: 640000,
      paidByParticipantId: "p1",
      category: "entertainment",
      date: "2026-11-15",
      splitJson: { p1: 320000, p2: 320000 }
    }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Tanmay" }
    ],
    selectedParticipantId: "p1"
  });

  // Stay = rank 0 (index 0), Entertainment = rank 1 (index 1), Food = rank 2 (index 2)
  assert.equal(stats.categoryTreemap.categories.length, 3);
  assert.equal(stats.categoryTreemap.categories[0].id, "stay");
  assert.equal(stats.categoryTreemap.categories[0].colorIndex, 0);
  assert.equal(stats.categoryTreemap.categories[0].isSingleBill, true);
  assert.equal(stats.categoryTreemap.categories[0].singleExpense.title, "Villa Stay");
  assert.equal(stats.categoryTreemap.categories[1].id, "entertainment");
  assert.equal(stats.categoryTreemap.categories[1].colorIndex, 1);
  assert.equal(stats.categoryTreemap.categories[1].isSingleBill, true);

  const foodTreemap = stats.categoryTreemap.categories[2];
  assert.equal(foodTreemap.isSingleBill, false);
  assert.equal(foodTreemap.singleExpense, null);
  assert.equal(foodTreemap.children.length, 10); // top 9 + Other (3 bills)
  assert.equal(foodTreemap.children[9].name, "Other (3 bills)");
  assert.equal(foodTreemap.children[9].amountMinor, 5000 + 10000 + 15000);

  // Top 5 expenses reuse identical category color indices
  assert.equal(stats.topExpenses.items.length, 5);
  assert.equal(stats.topExpenses.items[0].title, "Villa Stay");
  assert.equal(stats.topExpenses.items[0].categoryColorIndex, 0);
  assert.equal(stats.topExpenses.items[1].title, "Rafting");
  assert.equal(stats.topExpenses.items[1].categoryColorIndex, 1);

  // Spending DNA / Category Delta Bars auto-hide when all shares are equal within ₹0.50
  assert.equal(stats.spendingDna.show, false);
  assert.equal(stats.spendingDna.axes.length, 3);
  assert.equal(stats.expenseSizes.totalBills, 14);
  assert.equal(stats.splitStyle.hasMixedSplitModes, false);
  assert.equal(stats.splitStyle.items[0].label, "Equal");
});

test("allocateRoundedPercents sums exactly to 100% and delta bars sort + auto-show on uneven splits", () => {
  const rounded = allocateRoundedPercents([1, 1, 1]);
  assert.deepEqual(rounded, [34, 33, 33]);
  assert.equal(rounded.reduce((a, b) => a + b, 0), 100);

  const expenses = [
    {
      id: "e1",
      title: "Stay",
      amountMinor: 300000,
      paidByParticipantId: "p1",
      category: "stay",
      splitJson: { p1: 100000, p2: 100000, p3: 100000 } // delta 0
    },
    {
      id: "e2",
      title: "Paragliding",
      amountMinor: 200000,
      paidByParticipantId: "p1",
      category: "entertainment",
      splitJson: { p1: 200000 } // p1 = 2000, avg = 666.67 -> +1333.33
    },
    {
      id: "e3",
      title: "Food",
      amountMinor: 300000,
      paidByParticipantId: "p2",
      category: "food",
      splitJson: { p2: 150000, p3: 150000 } // p1 = 0, avg = 1000 -> -1000
    }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Tanmay" },
      { id: "p3", name: "Meera" }
    ],
    selectedParticipantId: "p1"
  });

  assert.equal(stats.spendingDna.show, true);
  assert.deepEqual(
    stats.spendingDna.axes.map((a) => a.shortLabel),
    ["Entertainment", "Stay", "Food"]
  );
  assert.ok(stats.spendingDna.axes[0].deltaMinor > 0);
  assert.equal(stats.spendingDna.axes[1].deltaMinor, 0);
  assert.ok(stats.spendingDna.axes[2].deltaMinor < 0);

  // Category treemap & Who Carried It percentages sum strictly to 100%
  assert.equal(
    stats.categoryTreemap.categories.reduce((s, c) => s + c.pct, 0),
    100
  );
  assert.equal(
    stats.whoCarriedIt.amount.reduce((s, c) => s + c.percent, 0),
    100
  );
  assert.equal(
    stats.whoCarriedIt.bills.reduce((s, c) => s + c.percent, 0),
    100
  );
});

test("mixed splitStyle uses 'Percent' label instead of '%'", () => {
  const expenses = [
    {
      id: "e1",
      title: "A",
      amountMinor: 10000,
      paidByParticipantId: "p1",
      category: "food",
      splitMode: "even",
      splitJson: { p1: 5000, p2: 5000 }
    },
    {
      id: "e2",
      title: "B",
      amountMinor: 10000,
      paidByParticipantId: "p1",
      category: "food",
      splitMode: "percentage",
      splitJson: { p1: 7000, p2: 3000 }
    }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants: [{ id: "p1", name: "Piyush" }, { id: "p2", name: "Tanmay" }]
  });

  assert.equal(stats.splitStyle.hasMixedSplitModes, true);
  assert.deepEqual(
    stats.splitStyle.items.map((i) => i.label),
    ["Equal", "Percent"]
  );
});

test("paidVsConsumed exposes settledDeltaMinor/afterSettlementsMinor and Who Carried It uses Person palette", () => {
  const expenses = [
    {
      id: "e1",
      title: "Hotel",
      amountMinor: 100000,
      paidByParticipantId: "p1",
      category: "stay",
      date: "2026-11-12",
      splitJson: { p1: 50000, p2: 50000 }
    },
    {
      id: "e2",
      title: "Dinner",
      amountMinor: 20000,
      paidByParticipantId: "p1",
      category: "food",
      date: "2026-11-13",
      splitJson: { p1: 10000, p2: 10000 }
    }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Kabir" }
    ],
    settlementHistory: [
      {
        id: "s1",
        fromParticipantId: "p2",
        toParticipantId: "p1",
        amountMinor: 40000,
        date: "2026-11-14"
      }
    ],
    selectedParticipantId: "p1"
  });

  const piyush = stats.paidVsConsumed.find((m) => m.id === "p1");
  const kabir = stats.paidVsConsumed.find((m) => m.id === "p2");
  assert.equal(piyush.netGapMinor, 60000);
  assert.equal(piyush.settledDeltaMinor, -40000);
  assert.equal(piyush.afterSettlementsMinor, 20000);
  assert.equal(kabir.netGapMinor, -60000);
  assert.equal(kabir.settledDeltaMinor, 40000);
  assert.equal(kabir.afterSettlementsMinor, -20000);

  assert.equal(stats.whoCarriedIt.amount[0].colorVar, "var(--chart-person-1)");
});

test("spendOverTime and calendarHeatmap enforce >=2 date and >=14 day gating", () => {
  const singleDate = computeSummaryStats({
    expenses: [
      {
        id: "e1",
        title: "Snacks",
        amountMinor: 15000,
        paidByParticipantId: "p1",
        category: "food",
        date: "2026-11-12",
        splitJson: { p1: 7500, p2: 7500 }
      }
    ],
    participants: [{ id: "p1", name: "A" }, { id: "p2", name: "B" }],
    selectedParticipantId: "p1"
  });
  assert.equal(singleDate.spendOverTime, null);
  assert.equal(singleDate.calendarHeatmap, null);
  assert.equal(singleDate.runningBalance, null);

  // 5-day trip: spendOverTime + runningBalance enabled, calendarHeatmap strictly null
  const fiveDay = computeSummaryStats({
    expenses: [
      {
        id: "e1",
        title: "Cab",
        amountMinor: 10000,
        paidByParticipantId: "p1",
        category: "transport",
        date: "2026-11-12",
        splitJson: { p1: 5000, p2: 5000 }
      },
      {
        id: "e2",
        title: "Resort",
        amountMinor: 50000,
        paidByParticipantId: "p2",
        category: "stay",
        date: "2026-11-16",
        splitJson: { p1: 25000, p2: 25000 }
      }
    ],
    participants: [{ id: "p1", name: "Piyush" }, { id: "p2", name: "Kabir" }],
    selectedParticipantId: ""
  });
  assert.equal(fiveDay.spendOverTime.show, true);
  assert.equal(fiveDay.spendOverTime.daySpan, 5);
  assert.equal(fiveDay.spendOverTime.days[1].topBillTitle, "Resort");
  assert.equal(fiveDay.spendOverTime.days[1].cumulativeMinor, 60000);
  assert.equal(fiveDay.calendarHeatmap, null);
  // View mode still shows Everyone runningBalance
  assert.equal(fiveDay.runningBalance.show, true);
  assert.equal(fiveDay.runningBalance.hasJustYou, false);
  assert.equal(fiveDay.runningBalance.everyone.members.length, 2);

  // 16-day trip unlocks calendarHeatmap with contiguous daily entries
  const sixteenDay = computeSummaryStats({
    expenses: [
      {
        id: "e1",
        title: "Start",
        amountMinor: 10000,
        paidByParticipantId: "p1",
        date: "2026-11-01",
        splitJson: { p1: 5000, p2: 5000 }
      },
      {
        id: "e2",
        title: "End",
        amountMinor: 25000,
        paidByParticipantId: "p2",
        date: "2026-11-16",
        splitJson: { p1: 12500, p2: 12500 }
      }
    ],
    participants: [{ id: "p1", name: "Piyush" }, { id: "p2", name: "Kabir" }],
    selectedParticipantId: "p1"
  });
  assert.equal(sixteenDay.calendarHeatmap.show, true);
  assert.equal(sixteenDay.calendarHeatmap.spanDays, 16);
  assert.equal(sixteenDay.calendarHeatmap.entries.length, 16);
  assert.equal(sixteenDay.calendarHeatmap.maxDailyMinor, 25000);
});

test("runningBalance.everyone caps >6 members to top 6 while keeping active user", () => {
  const participants = Array.from({ length: 8 }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `User ${idx + 1}`
  }));
  const expenses = [
    {
      id: "e1",
      title: "Big Hotel",
      amountMinor: 700000,
      paidByParticipantId: "p1",
      date: "2026-11-10",
      splitJson: { p1: 100000, p2: 100000, p3: 100000, p4: 100000, p5: 100000, p6: 100000, p7: 100000 }
    },
    {
      id: "e2",
      title: "Tea for User 8",
      amountMinor: 2000,
      paidByParticipantId: "p8",
      date: "2026-11-11",
      splitJson: { p8: 1000, p1: 1000 }
    }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants,
    selectedParticipantId: "p8"
  });

  assert.equal(stats.runningBalance.show, true);
  assert.equal(stats.runningBalance.everyone.isCapped, true);
  assert.equal(stats.runningBalance.everyone.members.length, 6);
  assert.ok(stats.runningBalance.everyone.members.some((m) => m.id === "p8"));
});

test("Group 5 settlementFlow (>=3 transfers) and memberCategoryMatrix compute Flow insights cleanly", () => {
  const expenses = [
    {
      id: "e1",
      title: "Villa",
      amountMinor: 300000,
      paidByParticipantId: "p1",
      category: "stay",
      date: "2026-11-12",
      splitJson: { p1: 100000, p2: 100000, p3: 50000, p4: 50000 }
    },
    {
      id: "e2",
      title: "Paragliding",
      amountMinor: 200000,
      paidByParticipantId: "p2",
      category: "entertainment",
      date: "2026-11-13",
      splitJson: { p1: 100000, p2: 100000 } // p3 = 0 on entertainment!
    },
    {
      id: "e3",
      title: "Cab",
      amountMinor: 70000,
      paidByParticipantId: "p3",
      category: "transport",
      date: "2026-11-14",
      splitJson: { p1: 30000, p2: 20000, p3: 20000 }
    }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Kabir" },
      { id: "p3", name: "Meera" },
      { id: "p4", name: "Rhea" }
    ],
    settlements: [
      { fromParticipantId: "p3", toParticipantId: "p1", amountMinor: 40000 },
      { fromParticipantId: "p4", toParticipantId: "p1", amountMinor: 30000 },
      { fromParticipantId: "p4", toParticipantId: "p2", amountMinor: 20000 }
    ],
    selectedParticipantId: "p1"
  });

  // debtWeb removed completely
  assert.equal("debtWeb" in stats, false);

  // settlementFlow requires >= 3 transfers
  assert.equal(stats.settlementFlow.show, true);
  assert.equal(stats.settlementFlow.transferCount, 3);
  assert.equal(stats.settlementFlow.links[0].source, "Meera");
  assert.equal(stats.settlementFlow.links[0].target, "Piyush (You)");
  assert.equal(stats.settlementFlow.links[0].amountMinor, 40000);

  // memberCategoryMatrix
  assert.equal(stats.memberCategoryMatrix.show, true);
  assert.equal(stats.memberCategoryMatrix.columns.length, 3);
  assert.equal(stats.memberCategoryMatrix.rows[0].displayName, "Piyush (You)");
  const meeraEnt = stats.memberCategoryMatrix.cells.find(
    (c) => c.memberId === "p3" && c.categoryId === "entertainment"
  );
  assert.equal(meeraEnt.amountMinor, 0);
  assert.equal(meeraEnt.pctOfMemberTotal, 0);
});

test("Group 5 and small-group gating hide sparse bloat, trim upper brackets, and format whole compact money", () => {
  const expenses = [
    {
      id: "e1",
      title: "Tickets",
      amountMinor: 96000,
      paidByParticipantId: "p1",
      category: "entertainment",
      date: "2026-11-30",
      splitMode: "even",
      splitJson: { p1: 32000, p2: 32000, p3: 32000 }
    },
    {
      id: "e2",
      title: "Popcorn",
      amountMinor: 48000,
      paidByParticipantId: "p2",
      category: "food",
      date: "2026-11-30",
      splitMode: "even",
      splitJson: { p1: 16000, p2: 16000, p3: 16000 }
    },
    {
      id: "e3",
      title: "Cab",
      amountMinor: 18000,
      paidByParticipantId: "p3",
      category: "transport",
      date: "2026-11-30",
      splitMode: "even",
      splitJson: { p1: 6000, p2: 6000, p3: 6000 }
    }
  ];

  const stats = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Kabir" },
      { id: "p3", name: "Meera" }
    ],
    settlements: [
      { fromParticipantId: "p3", toParticipantId: "p1", amountMinor: 36000 },
      { fromParticipantId: "p2", toParticipantId: "p1", amountMinor: 6000 }
    ],
    selectedParticipantId: "p1"
  });

  // < 3 transfers hides settlementFlow; <= 4 bills hides topExpenses; <= 4 single-day events hides runningBalance
  assert.equal(stats.settlementFlow, null);
  assert.equal(stats.memberCategoryMatrix, null);
  assert.equal(stats.topExpenses, null);
  assert.equal(stats.runningBalance, null);

  // expenseSizes trims unused top brackets (5k+ dropped since max bill is ₹960, keeps <250 and 250-1k)
  assert.deepEqual(
    stats.expenseSizes.brackets.map((b) => b.id),
    ["lt250", "250to1k"]
  );

  // Busy single-day group (5+ events on 1 date) unlocks runningBalance with #1..#5 sequence labels
  const busySingleDay = computeSummaryStats({
    expenses: Array.from({ length: 5 }, (_, i) => ({
      id: `b-${i}`,
      title: `Bill ${i + 1}`,
      amountMinor: 20000,
      paidByParticipantId: i % 2 === 0 ? "p1" : "p2",
      category: "food",
      date: "2026-11-30",
      splitJson: { p1: 10000, p2: 10000 }
    })),
    participants: [{ id: "p1", name: "Piyush" }, { id: "p2", name: "Kabir" }],
    selectedParticipantId: "p1"
  });
  assert.equal(busySingleDay.runningBalance.show, true);
  assert.equal(busySingleDay.runningBalance.isSingleDay, true);
  assert.deepEqual(
    busySingleDay.runningBalance.justYou.points.map((p) => p.label),
    ["Start", "#1", "#2", "#3", "#4", "#5"]
  );

  // Whole compact rupee formatting for dense matrix cells
  assert.equal(formatWholeCompactMoney(10333, "INR"), "₹103");
  assert.equal(formatWholeCompactMoney(368000, "INR"), "₹3.7k");
  assert.equal(formatWholeCompactMoney(100000, "INR"), "₹1k");
});
