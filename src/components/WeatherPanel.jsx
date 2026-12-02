import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CloudSun, RefreshCw, TriangleAlert } from "lucide-react";
import { getWeather } from "@/lib/server-fns";
import { fmtDateTime } from "@/lib/format";

/**
 * One real outside API call, deliberately isolated: its own query, its own error state,
 * and nothing else on the page depends on it succeeding.
 */
export default function WeatherPanel() {
  const fetchWeather = useServerFn(getWeather);
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["weather"],
    queryFn: () => fetchWeather(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const failed = error || (data && data.ok === false);

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CloudSun className="h-4 w-4 text-muted-foreground" />
            Outside data source
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Open-Meteo · no credential · fixed location, not your location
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
        <p className="mt-4 text-sm text-muted-foreground">Fetching from Open-Meteo…</p>
      ) : failed ? (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p className="flex items-center gap-1.5 font-medium">
            <TriangleAlert className="h-4 w-4" />
            Outside API unavailable
          </p>
          <p className="mt-1 text-sm">
            {data?.error_message || error?.message || "The weather request failed."} No saved reading is available yet,
            so there is nothing to fall back to. This failure is isolated — work items, the dashboard and the agent are
            unaffected.
          </p>
          {data?.error_category ? <p className="mt-1 text-sm">Category: {data.error_category}</p> : null}
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-card px-3 py-1.5 text-sm font-medium text-red-800 hover:bg-red-100"
          >
            <RefreshCw className="h-4 w-4" /> Retry
          </button>
        </div>
      ) : data?.ok ? (
        <div className="mt-4">
          <p className="text-2xl font-semibold tabular-nums">{Math.round(data.temperature_c)}°C</p>
          <p className="text-sm text-muted-foreground">
            {data.location} · wind {Math.round(data.wind_kmh)} km/h
          </p>
          <dl className="mt-3 space-y-1 text-sm text-muted-foreground">
            <div className="flex justify-between gap-2">
              <dt>Source</dt>
              <dd className="text-foreground">{data.source}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Observed</dt>
              <dd className="text-foreground">{fmtDateTime(data.observed_at)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Fetched</dt>
              <dd className="text-foreground">{fmtDateTime(data.fetched_at)}</dd>
            </div>
          </dl>
          {data.cached ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Last updated {fmtDateTime(data.fetched_at)} · served from the saved reading
              {data.stale ? " because Open-Meteo could not be reached" : ""}.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}