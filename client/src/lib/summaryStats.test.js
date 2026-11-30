import test from "node:test";
import assert from "node:assert/strict";
import { classifySplitMode, computeSummaryStats } from "./summaryStats.js";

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
  assert.equal(stats.personal.yourShareMinor, 0);
  assert.equal(stats.personal.youPaidMinor, 0);
  assert.equal(stats.personal.deltaLabel, "On avg");
  assert.equal(stats.settlementProgress.progressPercent, 100);
  assert.equal(stats.settlementProgress.isAllSettled, false);
  assert.equal(stats.timeline.show, false);
  assert.equal(stats.fundingFlow.show, false);
  assert.equal(stats.perPersonCategoryMix.show, false);
  assert.equal(stats.spendingDna.show, false);
});

test("single expense computes personal delta cues, paid vs consumed, and auto-hides sparse Tier 2/3 charts", () => {
  const stats = computeSummaryStats({
    expenses: [
      {
        id: "e1",
        title: "Dinner",
        amountMinor: 150000,
        paidByParticipantId: "p1",
        category: "food",
        date: "2026-11-12T10:00:00.000Z",
        splitJson: { p1: 50000, p2: 100000 }
      }
    ],
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Tanmay" }
    ],
    settlements: [
      { fromParticipantId: "p2", toParticipantId: "p1", amountMinor: 100000 }
    ],
    settlementHistory: [],
    selectedParticipantId: "p1"
  });

  assert.equal(stats.totalSpendMinor, 150000);
  assert.equal(stats.avgPerPersonMinor, 75000);
  assert.equal(stats.personal.yourShareMinor, 50000);
  assert.equal(stats.personal.youPaidMinor, 150000);
  assert.equal(stats.personal.youPaidPercent, 100);
  assert.equal(stats.personal.deltaDirection, "down");
  assert.equal(stats.personal.deltaLabel, "-33% vs avg");

  assert.equal(stats.participantBreakdown[0].id, "p1");
  assert.equal(stats.participantBreakdown[0].paidMinor, 150000);
  assert.equal(stats.participantBreakdown[1].paidMinor, 0);

  assert.equal(stats.timeline.show, false);
  assert.equal(stats.fundingFlow.show, false);
  assert.equal(stats.perPersonCategoryMix.show, false);
  assert.equal(stats.spendingDna.show, false);

  assert.equal(stats.superlatives.banker.name, "Piyush");
  assert.equal(stats.superlatives.biggestSplurge.title, "Dinner");
  assert.equal(stats.superlatives.budgetKing.name, "Piyush");
  assert.equal(stats.superlatives.avgBillMinor, 150000);
  assert.equal(stats.billSizes.buckets[2].count, 1); // 1k-5k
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
  assert.equal(stats.categories[4].count, 3);
  assert.deepEqual(
    stats.categories.map((c) => c.colorVar),
    ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"]
  );
  assert.equal(stats.personal.deltaLabel, "On avg");
  assert.equal(stats.spendingDna.show, true);
  assert.equal(stats.spendingDna.axes.length, 6);
});

test("partial and completed settlements compute exact gauge percentages", () => {
  const expenses = [
    { id: "1", amountMinor: 1095400, paidByParticipantId: "p1", category: "stay", splitJson: { p1: 0, p2: 1095400 } }
  ];

  const partial = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Tanmay" }
    ],
    settlements: [{ fromParticipantId: "p2", toParticipantId: "p1", amountMinor: 472700 }],
    settlementHistory: [{ id: "s1", fromParticipantId: "p2", toParticipantId: "p1", amountMinor: 622700 }]
  });

  assert.equal(partial.settlementProgress.settledTotalMinor, 622700);
  assert.equal(partial.settlementProgress.remainingTotalMinor, 472700);
  assert.equal(partial.settlementProgress.totalObligationMinor, 1095400);
  assert.equal(partial.settlementProgress.progressPercent, 57);
  assert.equal(partial.settlementProgress.isAllSettled, false);

  const settled = computeSummaryStats({
    expenses,
    participants: [
      { id: "p1", name: "Piyush" },
      { id: "p2", name: "Tanmay" }
    ],
    settlements: [],
    settlementHistory: [{ id: "s1", fromParticipantId: "p2", toParticipantId: "p1", amountMinor: 1095400 }]
  });

  assert.equal(settled.settlementProgress.progressPercent, 100);
  assert.equal(settled.settlementProgress.isAllSettled, true);
});

test("rich multi-date, multi-category trip populates Tier 2 & Tier 3 metrics cleanly", () => {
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

  // Timeline
  assert.equal(stats.timeline.show, true);
  assert.equal(stats.timeline.days.length, 3);
  assert.equal(stats.timeline.daySpan, 4);
  assert.equal(stats.timeline.peakDay.dateKey, "2026-11-11");
  assert.equal(stats.timeline.totalMinor, 828400);

  // Sankey
  assert.equal(stats.fundingFlow.show, true);
  assert.equal(stats.fundingFlow.links.length, 4);
  assert.equal(stats.fundingFlow.topFlow.sourceName, "Ayush");
  assert.equal(stats.fundingFlow.topFlow.amountMinor, 600000);

  // Per-person category mix
  assert.equal(stats.perPersonCategoryMix.show, true);
  assert.equal(stats.perPersonCategoryMix.members.length, 3);

  // DNA Radar
  assert.equal(stats.spendingDna.show, true);
  assert.equal(stats.spendingDna.isPersonal, true);
  assert.equal(stats.spendingDna.axes.length, 4);

  // Superlatives
  assert.equal(stats.superlatives.banker.name, "Piyush");
  assert.equal(stats.superlatives.banker.billCount, 2);
  assert.equal(stats.superlatives.biggestSplurge.title, "Villa Stay");
  assert.equal(stats.superlatives.budgetKing.isEvenSplit, false);
  assert.equal(stats.superlatives.budgetKing.name, "Tanmay");

  // Bill Size buckets (<250, 250-1k, 1k-5k, 5k+)
  assert.deepEqual(
    stats.billSizes.buckets.map((b) => b.count),
    [1, 1, 1, 1]
  );

  // Split Styles
  assert.equal(classifySplitMode(expenses[0]), "equal");
  assert.equal(classifySplitMode(expenses[2]), "percent");
  assert.equal(classifySplitMode(expenses[3]), "exact");
  assert.equal(stats.splitStyles.items[0].count, 2); // Equal
  assert.equal(stats.splitStyles.items[1].count, 1); // Exact
  assert.equal(stats.splitStyles.items[2].count, 1); // %
});

test("equal shares trigger Even Split in Budget King", () => {
  const stats = computeSummaryStats({
    expenses: [
      {
        id: "e1",
        title: "Cab",
        amountMinor: 10000,
        paidByParticipantId: "p1",
        category: "transport",
        splitJson: { p1: 3334, p2: 3333, p3: 3333 }
      }
    ],
    participants: [
      { id: "p1", name: "A" },
      { id: "p2", name: "B" },
      { id: "p3", name: "C" }
    ]
  });

  assert.equal(stats.superlatives.budgetKing.isEvenSplit, true);
  assert.equal(stats.superlatives.budgetKing.evenShareMinor, 3333);
});
