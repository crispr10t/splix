import test from "node:test";
import assert from "node:assert/strict";
import { computeSummaryStats } from "./summaryStats.js";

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
});

test("single expense computes personal delta cues, paid vs consumed, and settlement progress without NaN", () => {
  const stats = computeSummaryStats({
    expenses: [
      {
        id: "e1",
        title: "Dinner",
        amountMinor: 150000,
        paidByParticipantId: "p1",
        category: "food",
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
  assert.equal(stats.participantBreakdown[0].consumedMinor, 50000);
  assert.equal(stats.participantBreakdown[1].id, "p2");
  assert.equal(stats.participantBreakdown[1].paidMinor, 0);
  assert.equal(stats.participantBreakdown[1].consumedMinor, 100000);

  assert.equal(stats.categories.length, 1);
  assert.equal(stats.categories[0].colorVar, "var(--chart-1)");
  assert.equal(stats.categories[0].percent, 100);

  assert.equal(stats.settlementProgress.progressPercent, 0);
  assert.equal(stats.settlementProgress.isAllSettled, false);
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
