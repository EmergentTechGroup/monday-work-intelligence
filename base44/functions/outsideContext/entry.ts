import { createClientFromRequest } from "npm:@base44/sdk";

/**
 * Outside context: US public holidays (Nager.Date) and a 7-day forecast.
 *
 * A backend function on purpose: this runtime's egress reaches both providers, while the app's
 * Cloudflare Worker is refused by Open-Meteo. The forecast reads Open-Meteo first with an 8 second
 * timeout, then falls back to the National Weather Service, which is common on shared egress IPs
 * ("Daily API request limit exceeded"). The result is cached for 30 minutes and every answer states
 * which provider supplied it and which provider failed. Destinations are fixed constants, so this
 * is a read-only reader, never a proxy: no caller-supplied URL, no secrets, no credits.
 * Signed-in callers only: anything else gets 401. Never throws: a failure answers ok:false with a
 * category, so the pages keep working.
 */
const TIMEOUT_MS = 8000;
const HOLIDAY_TTL_MS = 24 * 60 * 60 * 1000;
const FORECAST_TTL_MS = 30 * 60 * 1000;

const LOCATION = { label: "New York", latitude: 40.71, longitude: -74.01, timezone: "America/New_York" };
const COUNTRY = "US";
const USER_AGENT = "MondayWorkIntelligence/1.0";

type Holiday = { date: string; name: string };
type Day = {
  date: string;
  weather_code: number | null;
  temperature_max_c: number | null;
  precipitation_chance: number | null;
  wind_max_kmh: number | null;
};
type Detail = { host: string; status: number | null; reason: string };

/** A source that failed, keyed by provider, so a fallback still reports what went wrong. */
type SourceFailures = Record<string, string>;
type Forecast = { days: Day[]; source: "open_meteo" | "nws"; fetched_at: string; failures: SourceFailures };

let holidayCache: { at: number; data: Holiday[] } | null = null;
let forecastCache: { at: number; data: Forecast } | null = null;

class OutsideError extends Error {
  category: string;
  detail: Detail;
  failures: SourceFailures = {};

  constructor(category: string, detail: Detail) {
    super(detail.reason);
    this.category = category;
    this.detail = detail;
  }
}

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return "unknown";
  }
};

async function getJson(url: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const host = hostOf(url);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: "application/json", "user-agent": USER_AGENT },
    });
    if (response.status === 429) {
      const body = await response.text().catch(() => "");
      throw new OutsideError("rate_limit", { host, status: 429, reason: body.slice(0, 160) || "rate limited" });
    }
    if (!response.ok) {
      throw new OutsideError("malformed_response", { host, status: response.status, reason: `status ${response.status}` });
    }
    try {
      return await response.json();
    } catch {
      throw new OutsideError("malformed_response", { host, status: response.status, reason: "response was not JSON" });
    }
  } catch (error) {
    if (error instanceof OutsideError) throw error;
    const name = (error as { name?: string })?.name;
    if (name === "AbortError") {
      throw new OutsideError("timeout", { host, status: null, reason: "timed out after 8s" });
    }
    throw new OutsideError("malformed_response", {
      host,
      status: null,
      reason: String((error as { message?: string })?.message || "request failed").slice(0, 120),
    });
  } finally {
    clearTimeout(timer);
  }
}

async function readHolidays(): Promise<Holiday[]> {
  if (holidayCache && Date.now() - holidayCache.at < HOLIDAY_TTL_MS) return holidayCache.data;

  const year = new Date().getUTCFullYear();
  const lists = await Promise.all(
    [year, year + 1].map(async (target) => {
      const raw = await getJson(`https://date.nager.at/api/v3/PublicHolidays/${target}/${COUNTRY}`);
      if (!Array.isArray(raw)) {
        throw new OutsideError("malformed_response", {
          host: "date.nager.at",
          status: 200,
          reason: "response was not a list",
        });
      }
      return raw
        .filter((holiday: { date?: string; name?: string }) => holiday?.date && holiday?.name)
        .map((holiday: { date: string; name: string }) => ({ date: String(holiday.date).slice(0, 10), name: holiday.name }));
    }),
  );

  // Nager lists a few holidays twice (state and national variants); keep one row per date and name.
  const unique = new Map(lists.flat().map((holiday) => [`${holiday.date}|${holiday.name}`, holiday]));
  const data = [...unique.values()].sort((a, b) => a.date.localeCompare(b.date));
  holidayCache = { at: Date.now(), data };
  return data;
}

async function readOpenMeteo(): Promise<Day[]> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${LOCATION.latitude}` +
    `&longitude=${LOCATION.longitude}` +
    `&daily=weather_code,temperature_2m_max,precipitation_probability_max,wind_speed_10m_max` +
    `&timezone=${encodeURIComponent(LOCATION.timezone)}&forecast_days=7`;

  const raw = await getJson(url);
  const daily = raw?.daily;
  if (!Array.isArray(daily?.time)) {
    throw new OutsideError("malformed_response", {
      host: "api.open-meteo.com",
      status: 200,
      reason: "response had no daily series",
    });
  }

  return daily.time.map((date: string, index: number) => ({
    date: String(date).slice(0, 10),
    weather_code: daily.weather_code?.[index] ?? null,
    temperature_max_c: daily.temperature_2m_max?.[index] ?? null,
    precipitation_chance: daily.precipitation_probability_max?.[index] ?? null,
    wind_max_kmh: daily.wind_speed_10m_max?.[index] ?? null,
  }));
}

/** NWS text forecast mapped onto the same day shape and WMO-ish codes the panel understands. */
const codeFor = (text: string) => {
  const value = String(text || "").toLowerCase();
  if (value.includes("thunder")) return 95;
  if (value.includes("snow") || value.includes("sleet") || value.includes("ice")) return 71;
  if (value.includes("rain") || value.includes("shower")) return 61;
  if (value.includes("drizzle")) return 51;
  if (value.includes("fog")) return 45;
  if (value.includes("partly") || value.includes("mostly sunny") || value.includes("mostly clear")) return 2;
  if (value.includes("sunny") || value.includes("clear")) return 0;
  return 3;
};

const windKmh = (text: string) => {
  const numbers = String(text || "").match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
  return numbers.length ? Math.round(Math.max(...numbers) * 1.60934) : null;
};

async function readNwsForecast(): Promise<Day[]> {
  const points = await getJson(`https://api.weather.gov/points/${LOCATION.latitude},${LOCATION.longitude}`);
  const forecastUrl = points?.properties?.forecast;
  if (typeof forecastUrl !== "string" || !forecastUrl.startsWith("https://api.weather.gov/")) {
    throw new OutsideError("malformed_response", {
      host: "api.weather.gov",
      status: 200,
      reason: "no forecast url in the points response",
    });
  }

  const data = await getJson(forecastUrl);
  const periods = data?.properties?.periods;
  if (!Array.isArray(periods)) {
    throw new OutsideError("malformed_response", {
      host: "api.weather.gov",
      status: 200,
      reason: "response had no periods",
    });
  }

  const days = new Map<string, Day>();
  for (const period of periods) {
    if (!period?.isDaytime) continue;
    const date = String(period.startTime || "").slice(0, 10);
    if (!date || days.has(date)) continue;
    days.set(date, {
      date,
      weather_code: codeFor(period.shortForecast),
      temperature_max_c: typeof period.temperature === "number" ? Math.round(((period.temperature - 32) * 5) / 9) : null,
      precipitation_chance: period.probabilityOfPrecipitation?.value ?? null,
      wind_max_kmh: windKmh(period.windSpeed),
    });
  }

  if (!days.size) {
    throw new OutsideError("malformed_response", {
      host: "api.weather.gov",
      status: 200,
      reason: "no daytime periods",
    });
  }

  return [...days.values()].slice(0, 7);
}

/** Open-Meteo first, National Weather Service only when it fails. The cache keeps the provider and failures. */
async function readForecast(): Promise<Forecast> {
  if (forecastCache && Date.now() - forecastCache.at < FORECAST_TTL_MS) return forecastCache.data;

  const failures: SourceFailures = {};
  try {
    const data: Forecast = {
      days: await readOpenMeteo(),
      source: "open_meteo",
      fetched_at: new Date().toISOString(),
      failures,
    };
    forecastCache = { at: Date.now(), data };
    return data;
  } catch (primary) {
    const first = primary as OutsideError;
    failures.open_meteo = first.category || "malformed_response";
    try {
      const data: Forecast = {
        days: await readNwsForecast(),
        source: "nws",
        fetched_at: new Date().toISOString(),
        failures,
      };
      forecastCache = { at: Date.now(), data };
      return data;
    } catch (fallback) {
      const second = fallback as OutsideError;
      failures.nws = second?.category || "malformed_response";
      const error = new OutsideError(first.category || "malformed_response", {
        host: first.detail?.host || "api.open-meteo.com",
        status: first.detail?.status ?? null,
        reason: `${first.detail?.reason || "failed"} | fallback: ${second?.detail?.reason || "failed"}`.slice(0, 200),
      });
      error.failures = failures;
      throw error;
    }
  }
}

async function collect() {
  const [holidays, forecast] = await Promise.allSettled([readHolidays(), readForecast()]);
  const holidayData = holidays.status === "fulfilled" ? holidays.value : [];
  const forecastOk = forecast.status === "fulfilled";
  // A failed provider is reported even when the fallback supplied the forecast.
  const sourceFailures = forecastOk ? forecast.value.failures : (forecast.reason as OutsideError)?.failures || {};
  const failure = [holidays, forecast].find((result) => result.status === "rejected") as
    | PromiseRejectedResult
    | undefined;

  const shared = {
    location: LOCATION.label,
    forecast_source: forecastOk ? forecast.value.source : null,
    forecast_fetched_at: forecastOk ? forecast.value.fetched_at : null,
    source_failures: sourceFailures,
    holidays: holidayData,
    forecast: forecastOk ? forecast.value.days : [],
    fetched_at: new Date().toISOString(),
  };

  if (failure) {
    const error = failure.reason as OutsideError;
    return {
      ok: false,
      error_category: error?.category || "malformed_response",
      error_detail: error?.detail || { host: "unknown", status: null, reason: "unexpected failure" },
      ...shared,
    };
  }

  return { ok: true, error_category: "none", error_detail: null, ...shared };
}

export default async function (req: Request): Promise<Response> {
  if (req.method !== "GET" && req.method !== "POST") {
    return Response.json({ ok: false, error: "Use GET." }, { status: 405 });
  }

  // The app's own signed-in pages are the only callers; anything else gets 401.
  const base44 = createClientFromRequest(req);
  try {
    await base44.auth.me();
  } catch {
    return Response.json({ ok: false, error: "Sign in to read outside context." }, { status: 401 });
  }

  const payload = await collect().catch((error) => ({
    ok: false,
    error_category: "malformed_response",
    error_detail: { host: "unknown", status: null, reason: String(error?.message || "unexpected failure").slice(0, 120) },
    location: LOCATION.label,
    forecast_source: null,
    forecast_fetched_at: null,
    source_failures: {} as SourceFailures,
    holidays: [] as Holiday[],
    forecast: [] as Day[],
    fetched_at: new Date().toISOString(),
  }));

  return Response.json(payload, { headers: { "cache-control": "no-store" } });
}