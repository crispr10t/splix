import { UserAvatar } from "@/components/ui/avatar";
import { money } from "@/utils/format";

function getCellBorderClass(index, total) {
  if (total === 2) {
    return index === 0 ? "border-b sm:border-b-0 sm:border-r border-ink-100" : "";
  }
  if (total === 3) {
    if (index === 0) return "border-b sm:border-r border-ink-100";
    if (index === 1) return "border-b border-ink-100";
    return "sm:col-span-2";
  }
  if (total === 4) {
    if (index === 0) return "border-b sm:border-r border-ink-100";
    if (index === 1) return "border-b border-ink-100";
    if (index === 2) return "border-b sm:border-b-0 sm:border-r border-ink-100";
  }
  return "";
}

function getCellPaddingClass(index, total) {
  if (total === 2) {
    return index === 0
      ? "pb-2.5 sm:pb-0 sm:pr-4"
      : "pt-2.5 sm:pt-0 sm:pl-4";
  }
  if (total === 3) {
    if (index === 0) return "pb-3.5 sm:pr-4";
    if (index === 1) return "py-3.5 sm:pt-0 sm:pb-3.5 sm:pl-4";
    return "pt-3.5";
  }
  if (total === 4) {
    if (index === 0) return "pb-3.5 sm:pr-4";
    if (index === 1) return "py-3.5 sm:pt-0 sm:pb-3.5 sm:pl-4";
    if (index === 2) return "py-3.5 sm:pb-0 sm:pt-3.5 sm:pr-4";
    return "pt-3.5 sm:pl-4";
  }
  return "";
}

export function TripHighlightsCard({ tripHighlights, currency }) {
  const { biggestExpense, peakDay, banker, budgetKing } = tripHighlights || {};

  const items = [];

  if (biggestExpense) {
    const payerSuffix = biggestExpense.isPayerYou ? " (You)" : "";
    items.push({
      key: "biggest",
      label: "Biggest Expense",
      primary: biggestExpense.title,
      subtext: `${money(biggestExpense.amountMinor, currency)} · ${biggestExpense.payerName}${payerSuffix}`
    });
  }

  if (peakDay) {
    items.push({
      key: "peak-day",
      label: "Peak Day",
      primary: peakDay.label,
      subtext: `${money(peakDay.amountMinor, currency)} · ${peakDay.billCount} ${
        peakDay.billCount === 1 ? "bill" : "bills"
      }`
    });
  }

  if (banker) {
    items.push({
      key: "banker",
      label: "Most Bills Paid",
      personName: banker.name,
      isYou: banker.isYou,
      subtext: `${banker.billCount} of ${banker.totalBills} ${
        banker.totalBills === 1 ? "bill" : "bills"
      } · ${money(banker.paidMinor, currency)}`
    });
  }

  if (budgetKing) {
    const belowText =
      budgetKing.belowAvgPercent > 0
        ? `${budgetKing.belowAvgPercent}% below avg`
        : "Minimum share";
    items.push({
      key: "budget-king",
      label: "Lowest Share",
      personName: budgetKing.name,
      isYou: budgetKing.isYou,
      subtext: `${money(budgetKing.consumedMinor, currency)} · ${belowText}`
    });
  }

  if (items.length === 0) return null;

  return (
    <section
      aria-label="Highlights"
      className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0"
    >
      <div className={items.length <= 2 ? "mb-2" : "mb-3"}>
        <h3 className="text-sm font-semibold text-ink-900 leading-tight">
          Highlights
        </h3>
        <p className="mt-0.5 text-xs text-ink-400 leading-tight">
          Key milestones
        </p>
      </div>

      <div
        className={`flex-1 grid grid-cols-1 content-center ${
          items.length >= 2 ? "sm:grid-cols-2" : ""
        }`}
      >
        {items.map((item, idx) => (
          <div
            key={item.key}
            className={`min-w-0 flex flex-col justify-center ${getCellBorderClass(
              idx,
              items.length
            )} ${getCellPaddingClass(idx, items.length)}`}
          >
            <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">
              {item.label}
            </p>

            {item.personName ? (
              <div className="mt-1 flex items-center gap-1.5 min-w-0">
                <UserAvatar
                  name={item.personName}
                  size="xs"
                  showBorder={false}
                />
                <p className="text-sm font-semibold text-ink-950 truncate">
                  {item.personName}
                  {item.isYou && (
                    <span className="font-normal text-ink-500"> (You)</span>
                  )}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-sm font-semibold text-ink-950 truncate">
                {item.primary}
              </p>
            )}

            <p className="mt-0.5 text-xs text-ink-500 tabular-nums truncate">
              {item.subtext}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
