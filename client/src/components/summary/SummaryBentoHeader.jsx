import NumberFlow, { NumberFlowGroup } from "@number-flow/react";
import { getMoneyFlowProps } from "@/utils/format";

export function SummaryBentoHeader({ stats, currency }) {
  const {
    expenseCount,
    participantCount,
    totalSpendMinor,
    avgPerPersonMinor,
    personal,
    topPayer,
    largestExpense
  } = stats;

  const totalFlow = getMoneyFlowProps(totalSpendMinor, currency);
  const avgFlow = getMoneyFlowProps(avgPerPersonMinor, currency);

  const secondTile = personal
    ? {
        label: "Your Share",
        flow: getMoneyFlowProps(personal.yourShareMinor, currency),
        deltaText: personal.deltaLabel,
        deltaTone:
          personal.deltaDirection === "up"
            ? "text-amber-700"
            : personal.deltaDirection === "down"
            ? "text-leaf-700"
            : "text-ink-500"
      }
    : {
        label: "Top Payer",
        flow: getMoneyFlowProps(topPayer?.paidMinor || 0, currency),
        subtext: topPayer
          ? `${topPayer.name} · ${topPayer.paidSharePercent}%`
          : "No payments yet"
      };

  const thirdTile = personal
    ? {
        label: "You Paid",
        flow: getMoneyFlowProps(personal.youPaidMinor, currency),
        subtext:
          personal.youPaidBillCount === 1
            ? `${personal.youPaidPercent}% of total · 1 bill`
            : `${personal.youPaidPercent}% of total · ${personal.youPaidBillCount} bills`
      }
    : {
        label: "Largest Bill",
        flow: getMoneyFlowProps(largestExpense?.amountMinor || 0, currency),
        subtext: largestExpense?.title || "—"
      };

  const expenseWord = expenseCount === 1 ? "expense" : "expenses";
  const peopleWord = participantCount === 1 ? "person" : "people";
  const memberWord = participantCount === 1 ? "member" : "members";

  return (
    <NumberFlowGroup>
      <div className="md:col-span-2 grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Tile 1: Total Spend */}
        <div className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-3 sm:p-3.5 shadow-xs min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
            Total Spend
          </span>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-ink-950 tabular-nums tracking-tight truncate leading-tight">
            <NumberFlow
              value={totalFlow.value}
              locales={totalFlow.locales}
              format={totalFlow.format}
              prefix={totalFlow.prefix}
            />
          </p>
          <p className="mt-1 text-[11px] text-ink-500 tabular-nums truncate">
            {expenseCount} {expenseWord} &middot; {participantCount} {peopleWord}
          </p>
        </div>

        {/* Tile 2: Your Share (Edit) or Top Payer (View) */}
        <div className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-3 sm:p-3.5 shadow-xs min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
            {secondTile.label}
          </span>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-ink-950 tabular-nums tracking-tight truncate leading-tight">
            <NumberFlow
              value={secondTile.flow.value}
              locales={secondTile.flow.locales}
              format={secondTile.flow.format}
              prefix={secondTile.flow.prefix}
            />
          </p>
          {secondTile.deltaText ? (
            <p className={`mt-1 text-[11px] font-medium tabular-nums truncate ${secondTile.deltaTone}`}>
              {secondTile.deltaText}
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-ink-500 truncate">{secondTile.subtext}</p>
          )}
        </div>

        {/* Tile 3: You Paid (Edit) or Largest Bill (View) */}
        <div className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-3 sm:p-3.5 shadow-xs min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
            {thirdTile.label}
          </span>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-ink-950 tabular-nums tracking-tight truncate leading-tight">
            <NumberFlow
              value={thirdTile.flow.value}
              locales={thirdTile.flow.locales}
              format={thirdTile.flow.format}
              prefix={thirdTile.flow.prefix}
            />
          </p>
          <p className="mt-1 text-[11px] text-ink-500 tabular-nums truncate">
            {thirdTile.subtext}
          </p>
        </div>

        {/* Tile 4: Avg / Person */}
        <div className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-3 sm:p-3.5 shadow-xs min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
            Avg / Person
          </span>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-ink-950 tabular-nums tracking-tight truncate leading-tight">
            <NumberFlow
              value={avgFlow.value}
              locales={avgFlow.locales}
              format={avgFlow.format}
              prefix={avgFlow.prefix}
            />
          </p>
          <p className="mt-1 text-[11px] text-ink-500 tabular-nums truncate">
            Across {participantCount} {memberWord}
          </p>
        </div>
      </div>
    </NumberFlowGroup>
  );
}
