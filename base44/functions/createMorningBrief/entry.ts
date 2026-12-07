import { createClientFromRequest } from "npm:@base44/sdk";
import { DAY_MS, daysOverdue, isStalled, todayInNewYork } from "../../shared/dates.ts";

/**
 * The spoken morning brief: a 90 to 120 word executive summary of today's portfolio, turned into
 * audio with the "storm" voice and saved as one MorningBrief row per day.
 *
 * Facts come from the records the dashboard already shows: boards and items, today's risk
 * snapshots, and the deploy events the CI workflow posts. InvokeLLM runs on the default Automatic
 * model (no model passed) and one GenerateSpeech call turns the text into audio.
 *
 * A brief for today is replayed, never regenerated: a repeat run returns the stored text and
 * audio_url unless the caller sends { force: true } (the admin Regenerate button).
 *
 * Admin only: it spends credits and writes an admin-owned entity.
 * Output: { ok, reused, date, text, audio_url }
 */

const DEPLOY_WINDOW_DAYS = 7;
/** Risk Radar bands: under 25 low (on track), 25 to 50 elevated (needs attention), above 50 high (at risk). */
const LOW_BELOW = 25;
const HIGH_ABOVE = 50;

/** A snapshot belongs to a board by its Monday id, or by name for rows written before it was stored. */
const belongsTo = (row: any, board: any) =>
  board.external_id && row.board_external_id
    ? String(row.board_external_id) === String(board.external_id)
    : String(row.board_name || "") === String(board.name || "");

/** The newest snapshot for a board, the same one the Risk Radar card shows. */
function latestSnapshot(board: any, risks: any[]) {
  const rows = risks.filter((row) => belongsTo(row, board));
  if (!rows.length) return undefined;
  return [...rows].sort(
    (a, b) =>
      String(b.snapshot_date).localeCompare(String(a.snapshot_date)) ||
      String(b.created_date).localeCompare(String(a.created_date)),
  )[0];
}

/** Maps a score onto the radar band; a board with no snapshot yet has no band. */
function bandFor(score: number | undefined) {
  if (score === undefined) return "unscored";
  if (score > HIGH_ABOVE) return "high";
  if (score >= LOW_BELOW) return "elevated";
  return "low";
}
const MIN_WORDS = 90;
const MAX_WORDS = 120;

const BRIEF_SCHEMA = {
  type: "object",
  properties: {
    brief: {
      type: "string",
      description: "The 90 to 120 word spoken executive summary, as one flowing paragraph.",
    },
  },
  required: ["brief"],
};

const longDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/** Keeps the brief inside the spoken length: over the limit, it is cut at the last full sentence. */
function fitToSpokenLength(text: string) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  const words = clean.split(" ").filter(Boolean);
  if (words.length <= MAX_WORDS) return clean;
  const clipped = words.slice(0, MAX_WORDS).join(" ");
  const lastStop = clipped.lastIndexOf(". ");
  return lastStop > MIN_WORDS / 2 ? clipped.slice(0, lastStop + 1) : `${clipped.replace(/[,;:]$/, "")}.`;
}

function buildFacts({ today, boards, items, deploys, risks }: any) {
  const open = items.filter((item: any) => item.status !== "Done");
  const overdue = open.filter((item: any) => daysOverdue(item.due_date, today) > 0);
  const stalled = open.filter((item: any) => isStalled(item.status));

  // Same board set as the Risk Radar: active boards that have items.
  const scoredBoards = boards.filter((board: any) => board.is_active !== false && Number(board.item_count) > 0);

  const perBoard = scoredBoards.map((board: any) => {
    const boardItems = items.filter(
      (item: any) =>
        (item.board_external_id && item.board_external_id === board.external_id) ||
        item.board_name === board.name,
    );
    const boardOpen = boardItems.filter((item: any) => item.status !== "Done");
    const boardOverdue = boardOpen.filter((item: any) => daysOverdue(item.due_date, today) > 0);
    const boardStalled = boardOpen.filter((item: any) => isStalled(item.status));
    const snapshot = latestSnapshot(board, risks);
    const score = snapshot ? Math.max(0, Math.min(100, Math.round(Number(snapshot.risk_score) || 0))) : undefined;
    const band = bandFor(score);

    return {
      name: String(board.name || "Untitled board"),
      score,
      band,
      open: boardOpen.length,
      overdue: boardOverdue.length,
      stalled: boardStalled.length,
      action: snapshot?.recommended_action ? String(snapshot.recommended_action) : "",
    };
  });

  const recentDeploys = deploys.filter((event: any) => {
    const at = Date.parse(event.received_at || "");
    return Number.isFinite(at) && Date.now() - at <= DEPLOY_WINDOW_DAYS * DAY_MS;
  });

  const oldest = [...overdue].sort((a: any, b: any) => String(a.due_date).localeCompare(String(b.due_date)))[0];
  const worst = [...perBoard].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  const topAction =
    (worst?.action && worst.action) ||
    (oldest
      ? `Decide the next step on "${oldest.title}", overdue since ${oldest.due_date}.`
      : "Keep the current plan moving and confirm the next milestone with each owner.");

  return {
    today,
    boardCount: perBoard.length,
    itemCount: items.length,
    openCount: open.length,
    overdueCount: overdue.length,
    stalledCount: stalled.length,
    atRisk: perBoard.filter((board: any) => board.band === "high"),
    onTrack: perBoard.filter((board: any) => board.band === "low"),
    elevated: perBoard.filter((board: any) => board.band === "elevated"),
    unscored: perBoard.filter((board: any) => board.band === "unscored"),
    deployCount: recentDeploys.length,
    latestDeploy: recentDeploys[0]?.message || "",
    topAction,
  };
}

function buildBriefPrompt(facts: any) {
  const describe = (board: any) =>
    `${board.name}${board.score !== undefined ? ` - risk score ${board.score}` : ""}, ${board.open} open, ${board.overdue} overdue, ${board.stalled} blocked or stuck`;

  return [
    "You write the spoken morning brief an operations lead hears on the way into work.",
    "",
    `Write ${MIN_WORDS} to ${MAX_WORDS} words of plain, spoken English as one flowing paragraph. No headings, no bullet points, no markdown, no abbreviations read out as letters.`,
    "Cover, in this order: how the portfolio looks overall (how many boards are on track, how many need attention and how many are at risk), then the overdue work, then the CI/CD picture, and finish with the single most important action.",
    `Board wording follows the Risk Radar bands exactly: a board is "at risk" only if it is listed under Boards at risk (score above ${HIGH_ABOVE}); a board listed under Boards needing attention (score ${LOW_BELOW} to ${HIGH_ABOVE}) is described as "needs attention", never as at risk; a board under Boards on track (score under ${LOW_BELOW}) is on track. Do not call the portfolio at risk or concerning unless at least one board is at risk.`,
    "Start with \"Good morning\". Speak directly to the lead. Never invent a number, board, person or date, and name each board exactly as written below - never shorten or rename it.",
    "",
    "Facts (use only these):",
    `- Date: ${longDate(facts.today)}`,
    `- Portfolio: ${facts.boardCount} boards, ${facts.itemCount} items tracked, ${facts.openCount} open, ${facts.overdueCount} overdue, ${facts.stalledCount} blocked or stuck.`,
    `- Boards at risk, score above ${HIGH_ABOVE} (${facts.atRisk.length}): ${facts.atRisk.length ? facts.atRisk.map(describe).join("; ") : "none"}.`,
    `- Boards on track, score under ${LOW_BELOW} (${facts.onTrack.length}): ${facts.onTrack.length ? facts.onTrack.map(describe).join("; ") : "none"}.`,
    `- Boards needing attention, score ${LOW_BELOW} to ${HIGH_ABOVE} (${facts.elevated.length}): ${facts.elevated.length ? facts.elevated.map(describe).join("; ") : "none"}.`,
    ...(facts.unscored.length ? [`- Boards not yet scored (${facts.unscored.length}): ${facts.unscored.map(describe).join("; ")}. Mention them without a risk label.`] : []),
    `- CI/CD, last ${DEPLOY_WINDOW_DAYS} days: ${facts.deployCount} deploy${facts.deployCount === 1 ? "" : "s"} reached production, so every run reported to this app passed. Say it that way; never claim a failure count you were not given.${facts.latestDeploy ? ` Latest: "${facts.latestDeploy}".` : ""}`,
    `- Top action: ${facts.topAction}`,
    "",
    "Reply only with JSON matching the schema.",
  ].join("\n");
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
    return Response.json({ ok: false, error: "Sign in to build the morning brief." }, { status: 401 });
  }
  if (user?.role !== "admin") {
    return Response.json({ ok: false, error: "Admin role required." }, { status: 403 });
  }

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const force = body?.force === true;

  const asAdmin = base44.asServiceRole;
  const today = todayInNewYork();

  const existingPage = await asAdmin.entities.MorningBrief.filter({ date: today }, { limit: 1, sort: "-created_date" });
  const existing = (Array.isArray(existingPage) ? existingPage : existingPage?.items || [])[0];

  // Always replay the saved brief: today's audio is returned, not regenerated.
  if (existing?.audio_url && !force) {
    return Response.json({
      ok: true,
      reused: true,
      date: existing.date,
      text: existing.text,
      audio_url: existing.audio_url,
    });
  }

  const [boardPage, itemPage, deployPage, riskPage] = await Promise.all([
    asAdmin.entities.Board.list({ limit: 200, sort: "name" }),
    asAdmin.entities.WorkItem.list({ limit: 500, sort: "due_date" }),
    asAdmin.entities.DeploymentEvent.list({ limit: 100, sort: "-received_at" }),
    // Newest first, so each board's latest snapshot is in range even before today's 7 AM rebuild.
    asAdmin.entities.RiskSnapshot.list({ limit: 500, sort: "-snapshot_date" }),
  ]);

  const facts = buildFacts({
    today,
    boards: boardPage?.items ?? [],
    items: itemPage?.items ?? [],
    deploys: deployPage?.items ?? [],
    risks: Array.isArray(riskPage) ? riskPage : riskPage?.items ?? [],
  });

  const generated = await asAdmin.integrations.Core.InvokeLLM({
    prompt: buildBriefPrompt(facts),
    response_json_schema: BRIEF_SCHEMA,
  });
  const parsed = typeof generated === "string" ? JSON.parse(generated) : generated;
  const brief = fitToSpokenLength(String(parsed?.brief || ""));
  if (!brief) {
    return Response.json({ ok: false, error: "The model returned no brief. Try again." }, { status: 502 });
  }

  const speech = await asAdmin.integrations.Core.GenerateSpeech({ text: brief, voice: "storm" });
  const audioUrl = String(speech?.url || "");
  if (!audioUrl) {
    return Response.json({ ok: false, error: "The audio was not generated. Try again." }, { status: 502 });
  }

  const record = { date: today, text: brief, audio_url: audioUrl };
  if (existing?.id) await asAdmin.entities.MorningBrief.update(existing.id, record);
  else await asAdmin.entities.MorningBrief.create(record);

  return Response.json({ ok: true, reused: false, ...record });
}