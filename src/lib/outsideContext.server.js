import { HOLIDAY_COUNTRY, OUTSIDE_LOCATION } from "@/lib/outsideConfig";

const TIMEOUT_MS = 8000;
const HOLIDAY_TTL_MS = 24 * 60 * 60 * 1000;
const FORECAST_TTL_MS = 30 * 60 * 1000;

// In-memory caches: a warm isolate reuses them, a cold one refetches.
let holidayCache = { at: 0, data: null };
let forecastCache = { at: 0, data: null };

class OutsideError extends Error {
  constructor(category, message) {
    super(message);
    this.category = category;
  }
}

async function getJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { accept: "application/json" } });
    if (response.status === 429) throw new OutsideError("rate_limit", "The service is rate limiting requests.");
    if (!response.ok) throw new OutsideError("malformed_response", `Unexpected response status ${response.status}.`);
    try {
      return await response.json();
    } catch {
      throw new OutsideError("malformed_response", "The response was not valid JSON.");
    }
  } catch (error) {
    if (error instanceof OutsideError) throw error;
    if (error?.name === "AbortError") throw new OutsideError("timeout", "The request timed out after 8 seconds.");
    throw new OutsideError("malformed_response", "The request failed before a response arrived.");
  } finally {
    clearTimeout(timer);
  }
}

async function readHolidays() {
  if (holidayCache.data && Date.now() - holidayCache.at < HOLIDAY_TTL_MS) return holidayCache.data;

  const year = new Date().getUTCFullYear();
  const lists = await Promise.all(
    [year, year + 1].map(async (target) => {
      const raw = await getJson(`https://date.nager.at/api/v3/PublicHolidays/${target}/${HOLIDAY_COUNTRY}`);
      if (!Array.isArray(raw)) throw new OutsideError("malformed_response", "The holiday response was not a list.");
      return raw
        .filter((holiday) => holiday?.date && holiday?.name)
        .map((holiday) => ({ date: String(holiday.date).slice(0, 10), name: holiday.name }));
    }),
  );

  const data = lists.flat();
  holidayCache = { at: Date.now(), data };
  return data;
}

async function readForecast() {
  if (forecastCache.data && Date.now() - forecastCache.at < FORECAST_TTL_MS) return forecastCache.data;

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${OUTSIDE_LOCATION.latitude}` +
    `&longitude=${OUTSIDE_LOCATION.longitude}` +
    `&daily=weather_code,temperature_2m_max,precipitation_probability_max,wind_speed_10m_max` +
    `&timezone=${encodeURIComponent(OUTSIDE_LOCATION.timezone)}&forecast_days=7`;

  const raw = await getJson(url);
  const daily = raw?.daily;
  if (!Array.isArray(daily?.time)) throw new OutsideError("malformed_response", "The forecast response had no daily series.");

  const data = daily.time.map((date, index) => ({
    date: String(date).slice(0, 10),
    weather_code: daily.weather_code?.[index] ?? null,
    temperature_max_c: daily.temperature_2m_max?.[index] ?? null,
    precipitation_chance: daily.precipitation_probability_max?.[index] ?? null,
    wind_max_kmh: daily.wind_speed_10m_max?.[index] ?? null,
  }));

  forecastCache = { at: Date.now(), data };
  return data;
}

/**
 * Holidays and a 7-day forecast, read on the server. Never throws: a failure returns
 * ok:false with a category and whatever data was available, so pages keep working.
 */
export async function readOutsideContext() {
  const [holidays, forecast] = await Promise.allSettled([readHolidays(), readForecast()]);

  const holidayData = holidays.status === "fulfilled" ? holidays.value : [];
  const forecastData = forecast.status === "fulfilled" ? forecast.value : [];
  const failure = [holidays, forecast].find((result) => result.status === "rejected");

  if (failure) {
    return {
      ok: false,
      error_category: failure.reason?.category || "malformed_response",
      error_message: failure.reason?.message || "The outside data request failed.",
      location: OUTSIDE_LOCATION.label,
      holidays: holidayData,
      forecast: forecastData,
      fetched_at: new Date().toISOString(),
    };
  }

  return {
    ok: true,
    error_category: "none",
    error_message: null,
    location: OUTSIDE_LOCATION.label,
    holidays: holidayData,
    forecast: forecastData,
    fetched_at: new Date().toISOString(),
  };
}