import NumberFlow, { NumberFlowGroup } from "@number-flow/react";
import { getMoneyFlowProps, money } from "@/utils/format";

export function SummaryBentoHeader({ stats, currency }) {
  const {
    expenseCount,
    participantCount,
    totalSpendMinor,
    avgPerPersonMinor,
    avgBillMinor,
    personal,
    topPayer,
    largestExpense
  } = stats;

  const totalFlow = getMoneyFlowProps(totalSpendMinor, currency);
  const showAvgBill = expenseCount > 0 && avgBillMinor !== avgPerPersonMinor;

  const rightCard = personal
    ? {
        title: "Your Share",
        subtitle: "Personal split",
        flow: getMoneyFlowProps(personal.yourShareMinor, currency),
        isPersonal: true,
        kpis: [
          {
            label: "You Paid",
            value: `${money(personal.youPaidMinor, currency)} · ${personal.youPaidPercent}%`
          },
          {
            label: "Bills Paid",
            value: String(personal.youPaidBillCount)
          },
          {
            label: "vs Avg",
            value: personal.deltaLabel,
            tone:
              personal.deltaDirection === "up"
                ? "text-amber-700"
                : personal.deltaDirection === "down"
                ? "text-leaf-700"
                : "text-ink-600"
          }
        ]
      }
    : {
        title: "Top Payer",
        subtitle: "Largest contribution",
        flow: getMoneyFlowProps(topPayer?.paidMinor || 0, currency),
        isPersonal: false,
        kpis: [
          {
            label: "Member",
            value: topPayer?.name || "—"
          },
          {
            label: "Share of Total",
            value: `${topPayer?.paidSharePercent || 0}%`
          },
          {
            label: "Largest Bill",
            value: largestExpense ? money(largestExpense.amountMinor, currency) : "—"
          }
        ]
      };

  return (
    <NumberFlowGroup>
      <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
        {/* Left Hero: Total Spend */}
        <section
          aria-label="Total Spend"
          className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0"
        >
          <div className="min-w-0">
            <div>
              <h3 className="text-sm font-semibold text-ink-900 leading-tight">
                Total Spend
              </h3>
              <p className="mt-0.5 text-xs text-ink-400 leading-tight">
                Group total
              </p>
            </div>
            <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-ink-950 tabular-nums tracking-tight leading-none">
              <NumberFlow
                value={totalFlow.value}
                locales={totalFlow.locales}
                format={totalFlow.format}
                prefix={totalFlow.prefix}
              />
            </p>
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-ink-100 flex flex-wrap items-start gap-x-5 gap-y-1.5">
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-ink-400">Expenses</p>
              <p className="text-xs font-semibold text-ink-900 tabular-nums">{expenseCount}</p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-ink-400">Members</p>
              <p className="text-xs font-semibold text-ink-900 tabular-nums">{participantCount}</p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-ink-400">Avg / Person</p>
              <p className="text-xs font-semibold text-ink-900 tabular-nums">
                {money(avgPerPersonMinor, currency)}
              </p>
            </div>
            {showAvgBill && (
              <div className="min-w-0">
                <p className="text-[10px] font-medium text-ink-400">Avg Bill</p>
                <p className="text-xs font-semibold text-ink-900 tabular-nums">
                  {money(avgBillMinor, currency)}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Right Hero: Your Share / Top Payer */}
        <section
          aria-label={rightCard.title}
          className="flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0"
        >
          <div className="min-w-0">
            <div>
              <h3 className="text-sm font-semibold text-ink-900 leading-tight">
                {rightCard.title}
              </h3>
              <p className="mt-0.5 text-xs text-ink-400 leading-tight">
                {rightCard.subtitle}
              </p>
            </div>
            <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-ink-950 tabular-nums tracking-tight leading-none">
              <NumberFlow
                value={rightCard.flow.value}
                locales={rightCard.flow.locales}
                format={rightCard.flow.format}
                prefix={rightCard.flow.prefix}
              />
            </p>
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-ink-100 flex flex-wrap items-start gap-x-5 gap-y-1.5">
            {rightCard.kpis.map((kpi) => (
              <div key={kpi.label} className="min-w-0">
                <p className="text-[10px] font-medium text-ink-400">{kpi.label}</p>
                <p
                  className={`text-xs font-semibold tabular-nums truncate ${
                    kpi.tone || "text-ink-900"
                  }`}
                >
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </NumberFlowGroup>
  );
}
