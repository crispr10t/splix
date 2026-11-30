import NumberFlow from "@number-flow/react";
import { useReducedMotion } from "framer-motion";
import { PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer } from "recharts";
import { money } from "@/utils/format";

export function SettlementProgressCard({ settlementProgress, currency, className = "" }) {
  const prefersReducedMotion = useReducedMotion();
  const {
    settledTotalMinor,
    remainingTotalMinor,
    totalObligationMinor,
    progressPercent,
    isAllSettled,
    pendingCount
  } = settlementProgress;

  // Render uninterrupted track at 0%; only draw progress arc when progress > 0
  const chartData = [{ name: "Settled", value: progressPercent }];

  const statusPill = isAllSettled
    ? { label: "All Settled", tone: "bg-leaf-50 text-leaf-700 border-leaf-200/80" }
    : pendingCount === 1
    ? { label: "1 transfer left", tone: "bg-ink-100/80 text-ink-700 border-ink-200/80" }
    : { label: `${pendingCount} transfers left`, tone: "bg-ink-100/80 text-ink-700 border-ink-200/80" };

  return (
    <section
      aria-label="Settlement Progress"
      className={`flex flex-col justify-between rounded-2xl border border-ink-200/90 bg-white/95 p-4 sm:p-5 shadow-xs min-w-0 ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
          Settlement Progress
        </h3>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${statusPill.tone}`}
        >
          {statusPill.label}
        </span>
      </div>

      <div className="my-auto flex flex-col items-center pt-2">
        <div className="relative h-36 w-full max-w-[270px]">
          <ResponsiveContainer width="100%" height="100%">
            <RadialBarChart
              cx="50%"
              cy="86%"
              innerRadius="98%"
              outerRadius="128%"
              barSize={16}
              data={chartData}
              startAngle={180}
              endAngle={0}
            >
              <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
              <RadialBar
                dataKey="value"
                cornerRadius={progressPercent > 0 ? 12 : 0}
                fill={progressPercent > 0 ? "var(--status-owed)" : "transparent"}
                background={{ fill: "var(--chart-track)" }}
                isAnimationActive={!prefersReducedMotion}
              />
            </RadialBarChart>
          </ResponsiveContainer>

          {/* Center readout inside half-arc */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex flex-col items-center justify-end text-center">
            <div className="text-3xl font-bold tracking-tight text-ink-950 tabular-nums leading-none">
              <NumberFlow value={progressPercent} suffix="%" />
            </div>
            {isAllSettled ? (
              <span className="mt-1 inline-flex items-center rounded-full bg-leaf-50 px-2.5 py-0.5 text-[11px] font-semibold text-leaf-700">
                All Settled
              </span>
            ) : (
              <span className="mt-1 text-xs font-medium text-ink-500">Settled</span>
            )}
          </div>
        </div>

        <p className="mt-1 text-xs text-ink-500 tabular-nums text-center">
          {totalObligationMinor === 0 ? (
            "All balances are even — no transfers needed"
          ) : (
            <>
              <strong className="font-semibold text-ink-800">
                {money(settledTotalMinor, currency)}
              </strong>{" "}
              of{" "}
              <strong className="font-semibold text-ink-800">
                {money(totalObligationMinor, currency)}
              </strong>{" "}
              cleared
              {settledTotalMinor > 0 && remainingTotalMinor > 0 && (
                <span className="text-ink-400">
                  {" "}
                  &middot; {money(remainingTotalMinor, currency)} left
                </span>
              )}
            </>
          )}
        </p>
      </div>
    </section>
  );
}
