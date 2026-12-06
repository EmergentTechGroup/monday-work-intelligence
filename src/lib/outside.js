import { OUTDOOR_KEYWORDS } from "@/lib/outsideConfig";

const parse = (date) => new Date(`${date}T12:00:00Z`);

export const weekdayLabel = (date) =>
  parse(date).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });

export const monthDayLabel = (date) =>
  parse(date).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export const isWeekend = (date) => {
  const day = parse(date).getUTCDay();
  return day === 0 || day === 6;
};

export const addDays = (date, days) => {
  const next = parse(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};

export const nextWorkingDays = (start, count = 5) => {
  const days = [];
  let cursor = start;
  while (days.length < count) {
    if (!isWeekend(cursor)) days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
};

export const findHoliday = (date, holidays = []) => holidays.find((holiday) => holiday.date === date) || null;

export const forecastFor = (date, forecast = []) => forecast.find((day) => day.date === date) || null;

/** The provider name for the forecast_source the outsideContext function returns. */
export const forecastSourceLabel = (source) =>
  source === "open_meteo" ? "Open-Meteo" : source === "nws" ? "National Weather Service" : null;

export const matchesOutdoorKeyword = (item) => {
  const text = `${item?.title || ""} ${item?.board_name || ""}`.toLowerCase();
  return OUTDOOR_KEYWORDS.some((keyword) => text.includes(keyword));
};

export const weatherKind = (code) => {
  if (code === null || code === undefined) return "cloud";
  if (code === 0) return "sun";
  if (code <= 2) return "partly";
  if (code === 3 || (code >= 45 && code <= 48)) return "cloud";
  if (code >= 51 && code <= 67) return "rain";
  if (code >= 71 && code <= 77) return "snow";
  if (code >= 80 && code <= 82) return "rain";
  if (code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "cloud";
};