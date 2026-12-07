// Server-only helpers for the external integrations. Imported only from server functions.
// Secrets are read through the platform runtime; nothing here is ever bundled for the browser.
import { secrets } from "base44:runtime";

const MONDAY_API_URL = "https://api.monday.com/v2";
const MONDAY_API_VERSION = "2024-10";
const MONDAY_TIMEOUT_MS = 12000;

// Fixed, explicitly-labelled location. Never inferred from the visitor.
export const WEATHER_LOCATION = {
  name: "Tokyo, Japan (fixed location)",
  latitude: 35.6762,
  longitude: 139.6503,
};

export const hasMondayToken = () => Boolean(secrets.get("MONDAY_API_TOKEN"));

const sanitize = (value, max = 200) => String(value ?? "").replace(/\s+/g, " ").slice(0, max);

class IntegrationError extends Error {
  constructor(category, message) {
    super(message);
    this.category = category;
  }
}

const categorize = (error) => {
  if (error instanceof IntegrationError) return error.category;
  const status = error?.status;
  if (status === 401) return "auth";
  if (status === 403) return "permission";
  if (status === 429) return "rate_limit";
  if (error?.name === "TimeoutError" || error?.name === "AbortError") return "timeout";
  if (error instanceof SyntaxError) return "malformed_response";
  return "network";
};

const SAFE_MESSAGES = {
  auth: "Monday rejected the API token (401). The token is missing, expired or revoked.",
  permission: "The token is valid but not allowed to read these boards (403). Check the token's board access.",
  rate_limit: "Monday rate-limited the request (429). Wait and retry; this app does not auto-retry writes.",
  timeout: "The Monday API did not answer within 12s.",
  malformed_response: "Monday returned a response this app could not parse.",
  network: "Could not reach the Monday API.",
  unknown: "Unexpected integration failure.",
  not_configured: "No Monday API token is configured on the server.",
};

export const safeMessage = (category) => SAFE_MESSAGES[category] || SAFE_MESSAGES.unknown;

async function mondayGraphql(token, query, variables) {
  let response;
  try {
    response = await fetch(MONDAY_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: token,
        "API-Version": MONDAY_API_VERSION,
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(MONDAY_TIMEOUT_MS),
    });
  } catch (error) {
    throw new IntegrationError(categorize(error), safeMessage(categorize(error)));
  }

  if (!response.ok) {
    const category = categorize({ status: response.status });
    throw new IntegrationError(category, safeMessage(category));
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new IntegrationError("malformed_response", safeMessage("malformed_response"));
  }
  if (Array.isArray(payload?.errors) && payload.errors.length) {
    const message = sanitize(payload.errors[0]?.message, 160);
    const category = /rate limit|complexity/i.test(message) ? "rate_limit" : "malformed_response";
    throw new IntegrationError(category, safeMessage(category));
  }
  return payload?.data;
}

const columnText = (item, predicate) => {
  const column = (item.column_values || []).find(predicate);
  return column?.text ? sanitize(column.text, 80) : "";
};

// A board's team comes from its name: two known boards, everything else unassigned.
// Normalizing the name keeps a hyphen, an en dash and stray spacing from splitting a board off.
const TEAM_BY_BOARD = {
  "northeast workplace rollout": "facilities",
  "northeast workplace rollout - it & security": "it-security",
};

export const teamForBoardName = (name) => {
  const key = sanitize(name, 160)
    .toLowerCase()
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/\s*-\s*/g, " - ")
    .trim();
  return TEAM_BY_BOARD[key] || "unassigned";
};

const normalizeItem = (item, board) => ({
  external_id: String(item.id),
  board_external_id: String(board.id),
  board_name: sanitize(board.name, 120),
  team: teamForBoardName(board.name),
  title: sanitize(item.name, 240),
  status: columnText(item, (c) => c.type === "color" || c.column?.title?.toLowerCase() === "status") || "Not started",
  priority: columnText(item, (c) => c.column?.title?.toLowerCase() === "priority"),
  owner: columnText(item, (c) => c.type === "people" || c.column?.title?.toLowerCase() === "owner"),
  group_name: sanitize(item.group?.title, 80),
  due_date: (columnText(item, (c) => c.type === "date") || "").slice(0, 10),
  item_updated_at: item.updated_at || new Date().toISOString(),
  data_source: "monday_live",
});

// Fields mirrored from Monday onto every item row. A change in any of them is written even
// when the item's own updated_at did not move (a renamed board, a status edited in Monday).
const MIRRORED_FIELDS = ["board_name", "team", "title", "status", "priority", "owner", "group_name", "due_date"];

// Monday's default status labels: "Working on it" and "In progress" both mean work in flight.
const STATUS_MAP = {
  "in progress": "In progress",
  "in-progress": "In progress",
  "working on it": "In progress",
  working: "In progress",
  done: "Done",
  complete: "Done",
  blocked: "Blocked",
  stuck: "Stuck",
  "not started": "Not started",
};

const normalizeStatus = (raw) => STATUS_MAP[String(raw || "").toLowerCase()] || "Not started";

/**
 * Read-only Monday.com sync: discover boards, page through items, normalize, then upsert.
 * Never deletes local rows; an empty or partial read leaves existing data untouched.
 */
export async function syncMondayBoards({ asAdmin, triggeredBy }) {
  const startedAt = new Date().toISOString();
  const token = secrets.get("MONDAY_API_TOKEN");
  // The service card is derived from the last real run, so it can never drift from what happened.
  const markHealth = async ({ outcome, error_summary, inserted = 0, updated = 0, skipped = 0, boards_processed = 0 }) => {
    const state = outcome === "success" ? "live_tested" : outcome === "blocked" ? "blocked" : "configured_untested";
    const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    const detail =
      outcome === "success"
        ? `Live. Last sync ${stamp}Z: ${boards_processed} board(s), ${inserted} inserted, ${updated} updated, ${skipped} skipped.`
        : outcome === "blocked"
          ? "No Monday API token is present on the server, so the sync cannot read the live API."
          : `Configured, but the last run ended ${outcome}: ${error_summary || "no summary recorded"}.`;
    try {
      const rows = await asAdmin.entities.IntegrationHealth.filter({ service: { $regex: "monday", $options: "i" } });
      for (const row of rows) {
        await asAdmin.entities.IntegrationHealth.update(row.id, {
          state,
          state_detail: detail,
          last_verified_at: new Date().toISOString(),
        });
      }
    } catch {
      // The SyncRun row is the record of truth; a failed card update must not fail the sync.
    }
  };

  const writeRun = async (payload) => {
    const run = await asAdmin.entities.SyncRun.create({ triggered_by: triggeredBy, ...payload });
    await markHealth(payload);
    return run;
  };

  if (!token) {
    return writeRun({
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      source: "monday_api",
      outcome: "blocked",
      error_category: "not_configured",
      error_summary: safeMessage("not_configured"),
      triggered_by: triggeredBy,
    });
  }

  let boards = [];
  const items = [];
  let partial = false;
  let partialReason = "";

  try {
    const boardData = await mondayGraphql(
      token,
      `query { boards(limit: 25, state: active) { id name } }`,
      {},
    );
    boards = Array.isArray(boardData?.boards) ? boardData.boards : [];

    for (const board of boards) {
      let cursor = null;
      let pages = 0;
      do {
        const data = await mondayGraphql(
          token,
          `query ($board: ID!, $cursor: String) {
             boards(ids: [$board]) {
               id
               name
               items_page(limit: 100, cursor: $cursor) {
                 cursor
                 items {
                   id
                   name
                   updated_at
                   group { title }
                   column_values { id text type column { title } }
                 }
               }
             }
           }`,
          { board: String(board.id), cursor },
        );
        const page = data?.boards?.[0]?.items_page;
        const pageItems = Array.isArray(page?.items) ? page.items : [];
        for (const item of pageItems) items.push(normalizeItem(item, board));
        cursor = page?.cursor || null;
        pages += 1;
      } while (cursor && pages < 10);
    }
  } catch (error) {
    const category = categorize(error);
    return writeRun({
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      source: "monday_api",
      outcome: items.length ? "partial" : "failed",
      inserted: 0,
      updated: 0,
      skipped: 0,
      boards_processed: boards.length,
      error_category: category,
      error_summary: safeMessage(category),
      triggered_by: triggeredBy,
    });
  }

  if (!items.length) {
    return writeRun({
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      source: "monday_api",
      outcome: "partial",
      inserted: 0,
      updated: 0,
      skipped: 0,
      boards_processed: boards.length,
      error_category: "none",
      error_summary: "The API answered but returned no items. Local records were left untouched.",
      triggered_by: triggeredBy,
    });
  }

  // Upsert keyed on the stable external item id: repeats update, never duplicate.
  const existing = await asAdmin.entities.WorkItem.filter({ data_source: "monday_live" }, { limit: 1000 });
  const existingItems = Array.isArray(existing) ? existing : existing.items || [];
  const byExternalId = new Map(existingItems.map((row) => [row.external_id, row]));

  const toCreate = [];
  const toUpdate = [];
  let skipped = 0;

  for (const item of items) {
    const normalized = { ...item, status: normalizeStatus(item.status) };
    const match = byExternalId.get(item.external_id);
    if (match) {
      // A board rename or a field edited outside the item's own timestamp still has to land,
      // so compare the mirrored fields as well as the source-side timestamp.
      const changed = MIRRORED_FIELDS.filter((field) => String(match[field] ?? "") !== String(normalized[field] ?? ""));
      if (!changed.length && match.item_updated_at === item.item_updated_at) {
        skipped += 1;
      } else {
        toUpdate.push({ id: match.id, ...normalized });
      }
    } else {
      toCreate.push(normalized);
    }
  }

  if (toCreate.length) await asAdmin.entities.WorkItem.bulkCreate(toCreate);
  if (toUpdate.length) await asAdmin.entities.WorkItem.bulkUpdate(toUpdate);

  // Board metadata: upsert by external id as well.
  const existingBoards = await asAdmin.entities.Board.filter({ data_source: "monday_live" }, { limit: 100 });
  const boardRows = Array.isArray(existingBoards) ? existingBoards : existingBoards.items || [];
  const boardByExternal = new Map(boardRows.map((row) => [row.external_id, row]));
  for (const board of boards) {
    const count = items.filter((i) => String(i.board_external_id) === String(board.id)).length;
    const payload = {
      name: sanitize(board.name, 120),
      external_id: String(board.id),
      team: teamForBoardName(board.name),
      data_source: "monday_live",
      sync_state: "synced",
      is_active: true,
      last_synced_at: new Date().toISOString(),
      item_count: count,
    };
    const match = boardByExternal.get(String(board.id));
    if (match) await asAdmin.entities.Board.update(match.id, payload);
    else await asAdmin.entities.Board.create(payload);
  }

  // A board that no longer comes back from Monday is kept and marked inactive, so its old name
  // stops appearing on the radar. Nothing is deleted, and its items are left untouched.
  const activeIds = new Set(boards.map((board) => String(board.id)));
  const goneBoards = boardRows.filter(
    (row) => String(row.external_id || "") && !activeIds.has(String(row.external_id)) && row.is_active !== false,
  );
  if (goneBoards.length) {
    await asAdmin.entities.Board.bulkUpdate(goneBoards.map((row) => ({ id: row.id, is_active: false })));
  }

  // An unchanged re-run is a success with everything skipped; only a real read problem is "partial".
  const outcome = partial ? "partial" : "success";
  return writeRun({
    started_at: startedAt,
    finished_at: new Date().toISOString(),
    source: "monday_api",
    outcome,
    inserted: toCreate.length,
    updated: toUpdate.length,
    skipped,
    boards_processed: boards.length,
    error_category: "none",
    error_summary: partial ? partialReason : "",
    triggered_by: triggeredBy,
  });
}

const WEATHER_LOCATION_KEY = "tokyo";
const WEATHER_SOURCE = "Open-Meteo (no credential)";
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000;
const WEATHER_RETRY_BACKOFF_MS = 1500;

/** One Open-Meteo read. Never throws: a failure comes back as { ok: false }. */
async function readOpenMeteoOnce() {
  const params = new URLSearchParams({
    latitude: String(WEATHER_LOCATION.latitude),
    longitude: String(WEATHER_LOCATION.longitude),
    current: "temperature_2m,wind_speed_10m,weather_code",
    timezone: "UTC",
  });
  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) {
      return {
        ok: false,
        category: categorize({ status: response.status }),
        detail: `Open-Meteo answered HTTP ${response.status}.`,
      };
    }
    const payload = await response.json();
    const current = payload?.current;
    if (!current || typeof current.temperature_2m !== "number") {
      return { ok: false, category: "malformed_response", detail: "Open-Meteo returned an unexpected payload." };
    }
    return {
      ok: true,
      reading: {
        temperature_c: current.temperature_2m,
        wind_kmh: current.wind_speed_10m,
        weather_code: current.weather_code,
        observed_at: current.time,
        fetched_at: new Date().toISOString(),
      },
    };
  } catch (error) {
    const category = categorize(error);
    return {
      ok: false,
      category,
      detail: category === "timeout" ? "Open-Meteo did not answer within 8s." : "Could not reach Open-Meteo.",
    };
  }
}

const weatherPayload = (reading, { cached, stale, ageMinutes }) => ({
  ok: true,
  temperature_c: reading.temperature_c,
  wind_kmh: reading.wind_kmh,
  weather_code: reading.weather_code,
  observed_at: reading.observed_at,
  fetched_at: reading.fetched_at,
  location: WEATHER_LOCATION.name,
  source: WEATHER_SOURCE,
  cached,
  stale,
  age_minutes: Number.isFinite(ageMinutes) ? ageMinutes : null,
});

/** The stored reading is optional: if the store cannot be read, the live call still runs. */
async function loadCachedReading(asAdmin) {
  try {
    const page = await asAdmin.entities.WeatherReading.list({ limit: 1, sort: "-fetched_at" });
    return page?.items?.[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * Weather for the fixed location, read server-side and cached.
 * - A stored reading younger than 30 minutes is served without calling the API.
 * - Otherwise the API is called, retried once after a short backoff.
 * - If both attempts fail, the stored reading is served with its timestamp; an error is
 *   returned only when nothing has ever been stored.
 */
export async function readWeather({ asAdmin }) {
  const cached = await loadCachedReading(asAdmin);
  const ageMs = cached ? Date.now() - Date.parse(cached.fetched_at) : Number.POSITIVE_INFINITY;
  const ageMinutes = Math.floor(ageMs / 60000);

  if (cached && ageMs >= 0 && ageMs < WEATHER_CACHE_TTL_MS) {
    return weatherPayload(cached, { cached: true, stale: false, ageMinutes });
  }

  let attempt = await readOpenMeteoOnce();
  if (!attempt.ok) {
    await new Promise((resolve) => setTimeout(resolve, WEATHER_RETRY_BACKOFF_MS));
    attempt = await readOpenMeteoOnce();
  }

  if (attempt.ok) {
    const record = {
      location_key: WEATHER_LOCATION_KEY,
      location_name: WEATHER_LOCATION.name,
      source: WEATHER_SOURCE,
      ...attempt.reading,
    };
    try {
      if (cached) await asAdmin.entities.WeatherReading.update(cached.id, record);
      else await asAdmin.entities.WeatherReading.create(record);
    } catch {
      // The live reading is still returned; only the cache write failed.
    }
    return weatherPayload(record, { cached: false, stale: false, ageMinutes: 0 });
  }

  if (cached) {
    return weatherPayload(cached, { cached: true, stale: true, ageMinutes });
  }

  return {
    ok: false,
    error_category: attempt.category,
    error_message:
      attempt.category === "rate_limit"
        ? "Open-Meteo rate-limited this request (HTTP 429) and no earlier reading is stored yet. It limits by caller, so a retry in a minute is the fix."
        : attempt.detail,
    location: WEATHER_LOCATION.name,
    source: WEATHER_SOURCE,
  };
}

export const describeWeatherCode = (code) => {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Fog";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  return "Thunderstorm";
};