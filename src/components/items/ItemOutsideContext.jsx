import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { TriangleAlert } from "lucide-react";
import { getOutsideContext } from "@/lib/server-fns";
import { findHoliday, forecastFor, isWeekend, matchesOutdoorKeyword, monthDayLabel } from "@/lib/outside";
import { RAIN_WARNING_PERCENT, WIND_WARNING_KMH } from "@/lib/outsideConfig";

const round = (value) => (value === null || value === undefined ? "—" : Math.round(value));

export default function ItemOutsideContext({ item }) {
  const fetchOutside = useServerFn(getOutsideContext);
  const { data, isLoading } = useQuery({
    queryKey: ["outside-context"],
    queryFn: () => fetchOutside(),
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

  if (isLoading) {
    return <p className="mt-2 text-sm text-muted-foreground">Checking the calendar and forecast…</p>;
  }

  const due = item?.due_date ? String(item.due_date).slice(0, 10) : null;
  const holidays = data?.holidays ?? [];
  const forecast = data?.forecast ?? [];

  const holiday = due ? findHoliday(due, holidays) : null;
  if (due && (holiday || isWeekend(due))) {
    return (
      <p className="mt-2 text-sm">
        Due on {holiday ? holiday.name : "the weekend"}. Plan for the day before.
      </p>
    );
  }

  const day = due ? forecastFor(due, forecast) : null;
  if (day && matchesOutdoorKeyword(item)) {
    const rainy = (day.precipitation_chance ?? 0) >= RAIN_WARNING_PERCENT;
    const windy = (day.wind_max_kmh ?? 0) >= WIND_WARNING_KMH;

    return (
      <div className="mt-2 rounded-md border border-border bg-muted/40 p-2.5">
        <p className="text-sm">
          {monthDayLabel(due)}: {round(day.temperature_max_c)}°C, {round(day.precipitation_chance)}% rain, wind{" "}
          {round(day.wind_max_kmh)} km/h
        </p>
        {rainy || windy ? (
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-800">
            <TriangleAlert className="h-3 w-3" />
            {rainy && windy ? "Rain and wind risk" : rainy ? "Rain risk" : "Wind risk"}
          </span>
        ) : null}
        <p className="mt-1.5 text-xs text-muted-foreground">Matched by item name</p>
      </div>
    );
  }

  if (data && data.ok === false) {
    return (
      <p className="mt-2 text-sm text-muted-foreground">
        Outside data could not be loaded just now
        {data.error_category ? ` (${data.error_category})` : ""}.
      </p>
    );
  }

  return <p className="mt-2 text-sm text-muted-foreground">No calendar or weather risk found.</p>;
}