import WeatherIcon from "@/components/today/WeatherIcon";
import { findHoliday, forecastFor, monthDayLabel, nextWorkingDays, weekdayLabel } from "@/lib/outside";
import { OUTSIDE_LOCATION } from "@/lib/outsideConfig";
import { todayUtc } from "@/lib/format";

export default function ThisWeekStrip({ forecast = [], holidays = [], items = [] }) {
  const days = nextWorkingDays(todayUtc(), 5);

  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">This week</h2>
        <span className="text-xs text-muted-foreground">{OUTSIDE_LOCATION.label} · next 5 working days</span>
      </div>
      <div className="grid grid-cols-5 divide-x divide-border">
        {days.map((date) => {
          const holiday = findHoliday(date, holidays);
          const day = forecastFor(date, forecast);
          const dueCount = items.filter(
            (item) => item.status !== "Done" && String(item.due_date || "").slice(0, 10) === date,
          ).length;

          return (
            <div key={date} className="px-2 py-3 text-center">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {weekdayLabel(date)}
              </p>
              <p className="text-sm font-semibold">{monthDayLabel(date)}</p>
              <p className="mt-1.5 flex items-center justify-center gap-1 text-xs text-muted-foreground">
                <WeatherIcon code={day?.weather_code} />
                <span>{day?.precipitation_chance == null ? "—" : `${Math.round(day.precipitation_chance)}%`}</span>
              </p>
              <p className="mt-1 truncate text-[11px] text-muted-foreground" title={holiday?.name || undefined}>
                {holiday ? holiday.name : "\u00a0"}
              </p>
              <p className="mt-1.5">
                <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[11px] font-medium tabular-nums">
                  {dueCount} due
                </span>
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}