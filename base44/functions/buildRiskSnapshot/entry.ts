import { createClientFromRequest } from "npm:@base44/sdk";

/**
 * Portfolio risk radar: one risk score per board, computed from the boards and items the
 * dashboard already shows.
 *
 * One InvokeLLM call per board on the default Automatic model (no model passed), at most 25
 * boards and 25 items per prompt so no single run loops past that bound. An identical prompt
 * reuses its stored answer from AiCache for 24 hours, so a manual refresh on unchanged data
 * costs nothing. One RiskSnapshot row is saved per board.
 *
 * Admin only: it spends credits and writes an admin-owned entity.
 * Output: { ok, snapshot_date, boards, created, cached, failures[], message }
 */

const MAX_BOARDS = 25;
const MAX_ITEMS_PER_BOARD = 25;
const CACHE_MS = 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const RISK_SCHEMA = {
  type: "object",
  properties: {
    risk_score: {
      type: "number",
      description: "Risk for this board from 0 (calm, on track) to 100 (critical, stalling).",
    },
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
      description: "One sentence on why the score is what it is.",
    },
  },
  required: ["risk_score", "top_risks", "recommended_action", "summary"],
};

const todayInNewYork = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

const hashPrompt = (text: string) => {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return `${hash.toString(16)}-${text.length}`;
};

const daysOverdue = (dueDate: string, today: string) => {
  if (!dueDate) return 0;
  const diff = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dueDate}T00:00:00Z`)) / DAY_MS);
  return diff > 0 ? diff : 0;
};

function buildPrompt({ boardName, items, today }: { boardName: string; items: any[]; today: string }) {
  const open = items.filter((item) => item.status !== "Done");
  const overdue = open.filter((item) => daysOverdue(item.due_date, today) > 0);
  const blocked = open.filter((item) => item.status === "Blocked");
  const stuck = open.filter((item) => item.status === "Stuck");
  const unassigned = open.filter((item) => !String(item.owner || "").trim());

  const lines = items.map((item) => {
    const late = daysOverdue(item.due_date, today);
    const due = item.due_date ? `due ${item.due_date}${late ? ` (${late}d overdue)` : ""}` : "no due date";
    return `- ${item.title || "(untitled)"} | ${item.status || "unknown"} | ${String(item.owner || "").trim() || "unassigned"} | ${due}`;
  });

  return [
    "You score portfolio risk for one monday.com board so an operations lead can see, at a glance, which board needs attention first.",
    "",
    `Board: ${boardName}`,
    `Date: ${today}`,
    `Items: ${items.length} shown, ${open.length} open, ${overdue.length} overdue, ${blocked.length} blocked, ${stuck.length} stuck, ${unassigned.length} unassigned.`,
    "",
    lines.length ? lines.join("\n") : "- No items on this board.",
    "",
    "Score this board from 0 to 100 with this rubric:",
    "- 0-39 low: on track, few or no overdue, blocked or stuck items.",
    "- 40-70 elevated: several overdue items, blocked or stuck work, or important unowned work.",
    "- 71-100 high: work is stalling, with many overdue items, blocked or stuck work without an owner, or a deadline at risk.",
    "",
    "Rules: use only the items listed above; never invent an item, owner or date. Give exactly three risks, each a short phrase. The recommended action is one concrete step the owner can take. Reply only with JSON matching the schema.",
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

  const boards = (boardPage?.items ?? []).slice(0, MAX_BOARDS);
  const items = itemPage?.items ?? [];

  if (!boards.length) {
    return Response.json({
      ok: true,
      snapshot_date: today,
      boards: 0,
      created: 0,
      cached: 0,
      failures: [],
      message: "No boards to score yet.",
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

  let created = 0;
  let cached = 0;
  const failures: { board: string; error: string }[] = [];

  for (const board of boards) {
    const boardItems = byBoard.get(String(board.external_id || "")) ?? byBoard.get(String(board.name || "")) ?? [];
    const prompt = buildPrompt({
      boardName: String(board.name || "Untitled board"),
      items: boardItems.slice(0, MAX_ITEMS_PER_BOARD),
      today,
    });
    const key = hashPrompt(prompt);

    try {
      const stored = await readCachedAnswer(base44, key);
      let raw = stored;
      if (stored) {
        cached += 1;
      } else {
        raw = await asAdmin.integrations.Core.InvokeLLM({ prompt, response_json_schema: RISK_SCHEMA });
        await writeCachedAnswer(base44, key, typeof raw === "string" ? raw : JSON.stringify(raw));
      }

      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      const score = Math.max(0, Math.min(100, Math.round(Number(parsed?.risk_score) || 0)));
      const topRisks = (Array.isArray(parsed?.top_risks) ? parsed.top_risks : [])
        .map((risk: unknown) => String(risk || "").trim())
        .filter(Boolean)
        .slice(0, 3);

      const record = {
        snapshot_date: today,
        board_name: String(board.name || "Untitled board"),
        risk_score: score,
        top_risks: topRisks,
        recommended_action: String(parsed?.recommended_action || "").slice(0, 300),
        summary: String(parsed?.summary || "").slice(0, 400),
      };

      // One snapshot per board per day: a manual refresh replaces today's row instead of stacking one.
      const existing = await asAdmin.entities.RiskSnapshot.filter(
        { snapshot_date: today, board_name: record.board_name },
        { limit: 1 },
      );
      const existingRow = (Array.isArray(existing) ? existing : existing?.items || [])[0];
      if (existingRow?.id) await asAdmin.entities.RiskSnapshot.update(existingRow.id, record);
      else await asAdmin.entities.RiskSnapshot.create(record);
      created += 1;
    } catch (error: any) {
      failures.push({
        board: String(board.name || "Untitled board"),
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