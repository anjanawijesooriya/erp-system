import type { DailyFinancialRow } from "@erp/core/accounting";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatCompact(value: number) {
  const abs = Math.abs(value);
  const text = abs >= 1000 ? `${(abs / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })}k` : abs.toLocaleString();
  return value < 0 ? `-${text}` : text;
}

/**
 * A month of days, one cell per day, colored by that day's net profit/loss —
 * AsipBook's Daily Sales calendar, applied to P&L instead of just sales.
 * Plain server-rendered markup (no chart library, no client JS): a native
 * `title` attribute carries the revenue/expense breakdown on hover.
 */
export function PLCalendarChart({ month, days }: { month: string; days: DailyFinancialRow[] }) {
  const [year, mon] = month.split("-").map(Number);
  const firstWeekday = new Date(year!, mon! - 1, 1).getDay();
  const leadingBlanks = Array.from({ length: firstWeekday }, (_, i) => `blank-${i}`);

  return (
    <div>
      <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {WEEKDAYS.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {leadingBlanks.map((key) => (
          <div key={key} />
        ))}
        {days.map((day) => {
          const dayNum = Number(day.date.slice(8, 10));
          const hasActivity = day.revenue !== 0 || day.expenses !== 0;
          const isProfit = day.netProfit > 0;
          const isLoss = day.netProfit < 0;
          return (
            <div
              key={day.date}
              title={
                hasActivity
                  ? `${day.date}\nRevenue: ${day.revenue.toLocaleString()}\nExpenses: ${day.expenses.toLocaleString()}\nNet: ${day.netProfit.toLocaleString()}`
                  : `${day.date}\nNo activity`
              }
              className={`flex aspect-square flex-col items-center justify-center rounded-lg border text-center ${
                !hasActivity
                  ? "border-slate-100 bg-slate-50 text-slate-300"
                  : isProfit
                    ? "border-success-200 bg-success-50 text-success-700"
                    : isLoss
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
            >
              <span className="text-[11px] font-medium opacity-70">{dayNum}</span>
              {hasActivity && <span className="text-xs font-bold">{formatCompact(day.netProfit)}</span>}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-success-100 border border-success-200" /> Profit day
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-100 border border-rose-200" /> Loss day
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-50 border border-slate-100" /> No activity
        </span>
      </div>
    </div>
  );
}
