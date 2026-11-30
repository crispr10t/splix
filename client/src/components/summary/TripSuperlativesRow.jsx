import NumberFlow from "@number-flow/react";
import { getMoneyFlowProps, money } from "@/utils/format";

export function TripSuperlativesRow({ superlatives, expenseCount, currency }) {
  if (!superlatives || expenseCount === 0) {
    return null;
  }

  const { banker, biggestSplurge, budgetKing, avgBillMinor } = superlatives;
  const avgBillFlow = getMoneyFlowProps(avgBillMinor, currency);

  return (
    <div className="md:col-span-2 grid grid-cols-2 md:grid-cols-4 gap-3">
      {/* 1. The Banker */}
      <div className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-3 sm:p-3.5 shadow-xs min-w-0">
        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
          The Banker
        </span>
        <p className="mt-1 text-base sm:text-lg font-bold text-ink-950 tracking-tight truncate leading-tight">
          {banker?.name || "—"}
        </p>
        <p className="mt-1 text-[11px] text-ink-500 tabular-nums truncate">
          {banker
            ? `${banker.billCount} of ${banker.totalBills} ${
                banker.totalBills === 1 ? "bill" : "bills"
              } · ${money(banker.paidMinor, currency)}`
            : "No bills"}
        </p>
      </div>

      {/* 2. Biggest Splurge */}
      <div className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-3 sm:p-3.5 shadow-xs min-w-0">
        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
          Biggest Splurge
        </span>
        <p className="mt-1 text-base sm:text-lg font-bold text-ink-950 tracking-tight truncate leading-tight">
          {biggestSplurge?.title || "—"}
        </p>
        <p className="mt-1 text-[11px] text-ink-500 tabular-nums truncate">
          {biggestSplurge
            ? `${money(biggestSplurge.amountMinor, currency)} · Paid by ${biggestSplurge.payerName}`
            : "—"}
        </p>
      </div>

      {/* 3. Budget King */}
      <div className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-3 sm:p-3.5 shadow-xs min-w-0">
        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
          Budget King
        </span>
        <p className="mt-1 text-base sm:text-lg font-bold text-ink-950 tracking-tight truncate leading-tight">
          {budgetKing?.isEvenSplit ? "Even Split" : budgetKing?.name || "—"}
        </p>
        <p className="mt-1 text-[11px] text-ink-500 tabular-nums truncate">
          {budgetKing?.isEvenSplit
            ? `Everyone at ${money(budgetKing.evenShareMinor, currency)}`
            : budgetKing
            ? `${money(budgetKing.consumedMinor, currency)} · ${budgetKing.belowAvgPercent}% below avg`
            : "—"}
        </p>
      </div>

      {/* 4. Avg Bill Size */}
      <div className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-3 sm:p-3.5 shadow-xs min-w-0">
        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
          Avg Bill Size
        </span>
        <p className="mt-1 text-base sm:text-lg font-bold text-ink-950 tabular-nums tracking-tight truncate leading-tight">
          <NumberFlow
            value={avgBillFlow.value}
            locales={avgBillFlow.locales}
            format={avgBillFlow.format}
            prefix={avgBillFlow.prefix}
          />
        </p>
        <p className="mt-1 text-[11px] text-ink-500 tabular-nums truncate">
          Across {expenseCount} {expenseCount === 1 ? "bill" : "bills"}
        </p>
      </div>
    </div>
  );
}
