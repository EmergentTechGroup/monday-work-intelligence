import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CloudSun, RefreshCw, TriangleAlert } from "lucide-react";
import { getOutsideContext } from "@/lib/server-fns";
import { fmtDateTime } from "@/lib/format";
import { forecastSourceLabel, monthDayLabel, weekdayLabel } from "@/lib/outside";
import WeatherIcon from "@/components/today/WeatherIcon";

const PROVIDER_NAMES = { open_meteo: "Open-Meteo", nws: "National Weather Service", nager: "Nager.Date" };

/**
 * The outside data source on Operations: the same outsideContext function the Today strip and the
 * item panel read (New York forecast and US public holidays), with the provider that answered and
 * any provider that failed. Isolated: its own query and its own error state, so nothing else on the
 * page depends on it.
 */
export default function WeatherPanel() {
  const fetchOutside = useServerFn(getOutsideContext);
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["outside-context", "operations"],
    queryFn: () => fetchOutside(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const today = data?.forecast?.[0] ?? null;
  const failures = Object.entries(data?.source_failures ?? {});
  const todayDate = today?.date ?? new Date().toISOString().slice(0, 10);
  const nextHoliday = (data?.holidays ?? []).find((holiday) => holiday.date >= todayDate) ?? null;
  const provider = forecastSourceLabel(data?.forecast_source);
  const failed = error || (data && data.ok === false && !today);

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CloudSun className="h-4 w-4 text-muted-foreground" />
            Outside data source
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            outsideContext function · Open-Meteo, National Weather Service fallback, Nager.Date holidays · no credential
          </p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-sm font-medium hover:bg-secondary disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Reading the forecast and holidays…</p>
      ) : failed ? (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p className="flex items-center gap-1.5 font-medium">
            <TriangleAlert className="h-4 w-4" />
            Outside data unavailable
          </p>
          <p className="mt-1 text-sm">
            {data?.error_detail?.reason || error?.message || "The outside data request failed."} This failure is
            isolated: work items, the dashboard and the agent are unaffected.
          </p>
          {data?.error_category ? <p className="mt-1 text-sm">Category: {data.error_category}</p> : null}
        </div>
      ) : (
        <div className="mt-4">
          {today ? (
            <div className="flex items-center gap-3">
              <WeatherIcon code={today.weather_code} className="h-6 w-6 text-muted-foreground" />
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {today.temperature_max_c === null ? "–" : `${Math.round(today.temperature_max_c)}°C`}
                </p>
                <p className="text-sm text-muted-foreground">
                  {data?.location} · {weekdayLabel(today.date)} {monthDayLabel(today.date)} high
                  {today.precipitation_chance === null ? "" : ` · rain ${today.precipitation_chance}%`}
                  {today.wind_max_kmh === null ? "" : ` · wind ${Math.round(today.wind_max_kmh)} km/h`}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No forecast in this answer.</p>
          )}
          <dl className="mt-3 space-y-1 text-sm text-muted-foreground">
            <div className="flex justify-between gap-2">
              <dt>Forecast from</dt>
              <dd className="text-foreground">{provider || "none"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Next US holiday</dt>
              <dd className="text-foreground">
                {nextHoliday ? `${nextHoliday.name}, ${monthDayLabel(nextHoliday.date)}` : "none listed"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Last updated</dt>
              <dd className="text-foreground">{fmtDateTime(data?.forecast_fetched_at || data?.fetched_at)}</dd>
            </div>
          </dl>
          {failures.length ? (
            <p className="mt-2 text-sm text-muted-foreground">
              {failures.map(([name, category]) => `${PROVIDER_NAMES[name] || name}: ${category}`).join(" · ")}
              {provider ? ` · answered by ${provider}` : ""}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
