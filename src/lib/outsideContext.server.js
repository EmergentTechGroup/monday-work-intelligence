import { OUTSIDE_LOCATION } from "@/lib/outsideConfig";

const empty = (error_category, detail) => ({
  ok: false,
  error_category,
  error_detail: detail,
  location: OUTSIDE_LOCATION.label,
  forecast_source: null,
  forecast_fetched_at: null,
  source_failures: {},
  holidays: [],
  forecast: [],
  fetched_at: new Date().toISOString(),
});

/**
 * Holidays and a 7-day forecast, read by the app's outsideContext backend function.
 *
 * The read lives there on purpose: this app's Cloudflare Worker egress is refused by Open-Meteo
 * ("Daily API request limit exceeded"), while the function's runtime reaches both providers.
 * Never throws: a failure returns ok:false with a category, so pages keep working.
 */
export async function readOutsideContext({ base44 } = {}) {
  if (!base44?.functions?.invoke) {
    return empty("malformed_response", { host: "functions/outsideContext", status: null, reason: "no client" });
  }

  try {
    const response = await base44.functions.invoke("outsideContext", {});
    const payload = response?.data ?? response;
    if (payload && typeof payload.ok === "boolean" && Array.isArray(payload.holidays) && Array.isArray(payload.forecast)) {
      return payload;
    }
    return empty("malformed_response", {
      host: "functions/outsideContext",
      status: null,
      reason: "unexpected payload",
    });
  } catch (error) {
    return empty("malformed_response", {
      host: "functions/outsideContext",
      status: error?.status ?? null,
      reason: String(error?.message || "the function call failed").slice(0, 120),
    });
  }
}