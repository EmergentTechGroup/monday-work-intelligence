import { createClientFromRequest } from "npm:@base44/sdk";
import { DAY_MS, daysOverdue, todayInNewYork } from "../../shared/dates.ts";

/**
 * Portfolio risk radar: one risk score per board, computed from the boards and items the
 * dashboard already shows.
 *
 * The score is deterministic: the same board data always produces the same number, so the model
 * is used only for the three risks, the recommended action and the summary.
 *
 * Only active boards that came back with items in the latest sync are scored, so a board that
 * disappeared from monday.com stops producing snapshots. Nothing is ever deleted.
 *
 * One InvokeLLM call per board on the default Automatic model (no model passed), at most 25
 * boards and 25 items per prompt so no single run loops past that bound. An identical prompt
 * reuses its stored answer from AiCache for 24 hours, so a manual refresh on unchanged data
 * costs nothing. One RiskSnapshot row is saved per board per day.
 *
 * Admin only: it spends credits and writes an admin-owned entity.
 * Output: { ok, snapshot_date, boards, created, cached, failures[], message }
 */

const MAX_BOARDS = 25;
const MAX_ITEMS_PER_BOARD = 25;
const CACHE_MS = 24 * 60 * 60 * 1000;

// Score weights, per open item.
const WEIGHT_OVERDUE = 3;
const WEIGHT_STUCK = 3;
const WEIGHT_BLOCKED = 3;
const WEIGHT_DUE_SOON = 1;
const WEIGHT_NO_OWNER = 1;
// An item weighs only its single highest risk, so 3 is the most one item can contribute.
const MAX_ITEM_WEIGHT = Math.max(WEIGHT_OVERDUE, WEIGHT_STUCK, WEIGHT_BLOCKED, WEIGHT_DUE_SOON, WEIGHT_NO_OWNER);
const DUE_SOON_DAYS = 3;

// Priority multiplies each item's weight; 1.5 is the highest factor, so it sets the board maximum.
const PRIORITY_FACTORS: Record<string, number> = { critical: 1.5, high: 1.2, medium: 1, low: 0.8 };
const MAX_PRIORITY_FACTOR = 1.5;

// Recently completed work is a small credit, capped so it can never hide live risk.
const DONE_WINDOW_DAYS = 14;
const DONE_CREDIT_PER_ITEM = 3;
const MAX_DONE_CREDIT = 10;

const NARRATIVE_SCHEMA = {
  type: "object",
  properties: {
    top_risks: {
      type: "array",
      items: { type: "string" },
      description: "Exactly three short, specific risks, each under 100 characters.",
    },
    recommended_action: {
      type: "string",
      description: "One concrete next action for the owner, under 160 characters.",
    },
    summary: {
      type: "string",
      description: "One sentence on what drives the score, under 200 characters.",
    },
  },
  required: ["top_risks", "recommended_action", "summary"],
};

const hashPrompt = (text: string) => {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return `${hash.toString(16)}-${text.length}`;
};

const priorityFactor = (priority: unknown) =>
  PRIORITY_FACTORS[String(priority ?? "").trim().toLowerCase()] ?? 1;

/** Days from today to the due date: negative when overdue, null when there is no date. */
const daysAhead = (dueDate: string, today: string) => {
  if (!dueDate) return null;
  const diff = Math.round(
    (Date.parse(`${String(dueDate).slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS,
  );
  return Number.isFinite(diff) ? diff : null;
};

/** Done items whose last update falls inside the credit window. */
const completedRecently = (item: any, today: string) => {
  const stamp = item?.item_updated_at || item?.updated_date;
  if (!stamp) return false;
  const time = Date.parse(stamp);
  if (!Number.isFinite(time)) return false;
  return time >= Date.parse(`${today}T23:59:59Z`) - DONE_WINDOW_DAYS * DAY_MS;
};

/**
 * Deterministic 0-100 score:
 *   each open item weighs the highest of overdue 3, stuck 3, blocked 3, due within 3 days 1,
 *   no owner 1 (0 when none applies), multiplied by its priority (Critical 1.5, High 1.2,
 *   Medium 1, Low 0.8);
 *   the total is divided by the board's maximum (open items x 3 x 1.5) and scaled to 0-100;
 *   then up to 10 points of credit are subtracted for Done items in the last 14 days.
 */
function scoreBoard(items: any[], today: string) {
  const open = items.filter((item) => item.status !== "Done");
  const counts = { overdue: 0, stuck: 0, blocked: 0, dueSoon: 0, unowned: 0 };

  let weighted = 0;
  for (const item of open) {
    const ahead = daysAhead(item.due_date, today);
    let weight = 0;

    if (ahead !== null && ahead < 0) {
      weight = Math.max(weight, WEIGHT_OVERDUE);
      counts.overdue += 1;
    }
    if (item.status === "Stuck") {
      weight = Math.max(weight, WEIGHT_STUCK);
      counts.stuck += 1;
    }
    if (item.status === "Blocked") {
      weight = Math.max(weight, WEIGHT_BLOCKED);
      counts.blocked += 1;
    }
    if (ahead !== null && ahead >= 0 && ahead <= DUE_SOON_DAYS) {
      weight = Math.max(weight, WEIGHT_DUE_SOON);
      counts.dueSoon += 1;
    }
    if (!String(item.owner || "").trim()) {
      weight = Math.max(weight, WEIGHT_NO_OWNER);
      counts.unowned += 1;
    }

    weighted += weight * priorityFactor(item.priority);
  }

  const maximum = open.length * MAX_ITEM_WEIGHT * MAX_PRIORITY_FACTOR;
  const raw = maximum > 0 ? (weighted / maximum) * 100 : 0;
  const done = items.filter((item) => item.status === "Done" && completedRecently(item, today)).length;
  const credit = Math.min(MAX_DONE_CREDIT, done * DONE_CREDIT_PER_ITEM);

  return {
    score: Math.max(0, Math.min(100, Math.round(raw - credit))),
    open: open.length,
    done,
    credit,
    ...counts,
  };
}

function buildNarrativePrompt({
  boardName,
  items,
  today,
  scored,
}: {
  boardName: string;
  items: any[];
  today: string;
  scored: ReturnType<typeof scoreBoard>;
}) {
  const lines = items.map((item) => {
    const late = daysOverdue(item.due_date, today);
    const due = item.due_date ? `due ${item.due_date}${late ? ` (${late}d overdue)` : ""}` : "no due date";
    const priority = String(item.priority || "").trim() || "no priority";
    return `- ${item.title || "(untitled)"} | ${item.status || "unknown"} | ${priority} | ${String(item.owner || "").trim() || "unassigned"} | ${due}`;
  });

  return [
    "You write the short narrative under a risk score on an operations dashboard for one monday.com board.",
    "",
    `Board: ${boardName}`,
    `Date: ${today}`,
    `Computed risk score: ${scored.score} of 100.`,
    `Among ${scored.open} open items: ${scored.overdue} overdue, ${scored.stuck} stuck, ${scored.blocked} blocked, ${scored.dueSoon} due within ${DUE_SOON_DAYS} days, ${scored.unowned} with no owner. ${scored.done} Done in the last ${DONE_WINDOW_DAYS} days gave ${scored.credit} points of credit.`,
    "",
    lines.length ? lines.join("\n") : "- No items on this board.",
    "",
    "The score is already computed and fixed: never state a different number, and never suggest changing it.",
    "Write exactly three risks, each a short phrase under 100 characters, naming what actually drives the score.",
    "Write one concrete recommended action the owner can take, under 160 characters.",
    "Write one summary sentence, under 200 characters, on what drives the score.",
    "Use only the items listed above; never invent an item, owner or date. Reply only with JSON matching the schema.",
  ].join("\n");
}

async function readCachedAnswer(base44: any, key: string) {
  try {
    const page = await base44.asServiceRole.entities.AiCache.filter(
      { key },
      { limit: 1, sort: "-created_date" },
    );
    const row = (Array.isArray(page) ? page : page?.items || [])[0];
    if (!row?.answer) return null;
    const age = Date.now() - Date.parse(row.created_date);
    return Number.isFinite(age) && age <= CACHE_MS ? row.answer : null;
  } catch {
    return null;
  }
}

async function writeCachedAnswer(base44: any, key: string, answer: string) {
  try {
    await base44.asServiceRole.entities.AiCache.create({
      key,
      kind: "llm",
      model: "automatic",
      answer,
      expires_at: new Date(Date.now() + CACHE_MS).toISOString(),
    });
  } catch {
    // A cache write must never turn a good snapshot into a failure.
  }
}

export default async function (req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ ok: false, error: "Use POST." }, { status: 405 });
  }

  const base44 = createClientFromRequest(req);

  let user: any;
  try {
    user = await base44.auth.me();
  } catch {
    return Response.json({ ok: false, error: "Sign in to build the risk radar." }, { status: 401 });
  }
  if (user?.role !== "admin") {
    return Response.json({ ok: false, error: "Admin role required." }, { status: 403 });
  }

  const asAdmin = base44.asServiceRole;
  const today = todayInNewYork();

  const [boardPage, itemPage] = await Promise.all([
    asAdmin.entities.Board.list({ limit: 200, sort: "name" }),
    asAdmin.entities.WorkItem.list({ limit: 500, sort: "due_date" }),
  ]);

  // Active boards that came back with items in the latest sync, and only those.
  const boards = (boardPage?.items ?? [])
    .filter((board: any) => board.is_active !== false && Number(board.item_count) > 0)
    .slice(0, MAX_BOARDS);
  const items = itemPage?.items ?? [];

  if (!boards.length) {
    return Response.json({
      ok: true,
      snapshot_date: today,
      boards: 0,
      created: 0,
      cached: 0,
      failures: [],
      message: "No active boards with items to score yet.",
    });
  }

  const byBoard = new Map<string, any[]>();
  for (const item of items) {
    const key = String(item.board_external_id || item.board_name || "");
    if (!key) continue;
    const list = byBoard.get(key) ?? [];
    list.push(item);
    byBoard.set(key, list);
  }

  // Today's rows, so a refresh replaces them instead of stacking a second snapshot.
  const todayPage = await asAdmin.entities.RiskSnapshot.filter({ snapshot_date: today }, { limit: 200 });
  const todayRows = Array.isArray(todayPage) ? todayPage : todayPage?.items || [];
  const todayByBoard = new Map<string, any>();
  for (const row of todayRows) {
    if (row.board_external_id) todayByBoard.set(String(row.board_external_id), row);
    if (row.board_name) todayByBoard.set(`name:${row.board_name}`, row);
  }

  let created = 0;
  let cached = 0;
  const failures: { board: string; error: string }[] = [];

  for (const board of boards) {
    const boardName = String(board.name || "Untitled board");
    const externalId = String(board.external_id || "");
    const boardItems = byBoard.get(externalId) ?? byBoard.get(boardName) ?? [];
    const scored = scoreBoard(boardItems, today);
    const prompt = buildNarrativePrompt({
      boardName,
      items: boardItems.slice(0, MAX_ITEMS_PER_BOARD),
      today,
      scored,
    });
    const key = hashPrompt(prompt);

    try {
      const stored = await readCachedAnswer(base44, key);
      let raw = stored;
      if (stored) {
        cached += 1;
      } else {
        raw = await asAdmin.integrations.Core.InvokeLLM({ prompt, response_json_schema: NARRATIVE_SCHEMA });
        await writeCachedAnswer(base44, key, typeof raw === "string" ? raw : JSON.stringify(raw));
      }

      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      const topRisks = (Array.isArray(parsed?.top_risks) ? parsed.top_risks : [])
        .map((risk: unknown) => String(risk || "").trim())
        .filter(Boolean)
        .slice(0, 3);

      const record = {
        snapshot_date: today,
        board_name: boardName,
        board_external_id: externalId,
        team: board.team || "unassigned",
        risk_score: scored.score,
        top_risks: topRisks,
        recommended_action: String(parsed?.recommended_action || "").slice(0, 300),
        summary: String(parsed?.summary || "").slice(0, 400),
      };

      const existingRow = todayByBoard.get(externalId) ?? todayByBoard.get(`name:${boardName}`);
      if (existingRow?.id) await asAdmin.entities.RiskSnapshot.update(existingRow.id, record);
      else await asAdmin.entities.RiskSnapshot.create(record);
      created += 1;
    } catch (error: any) {
      failures.push({
        board: boardName,
        error: String(error?.message || error).slice(0, 200),
      });
    }
  }

  return Response.json({
    ok: failures.length === 0,
    snapshot_date: today,
    boards: boards.length,
    created,
    cached,
    failures,
    message: failures.length
      ? `${created} of ${boards.length} boards scored.`
      : `Scored ${created} board${created === 1 ? "" : "s"}.`,
  });
}