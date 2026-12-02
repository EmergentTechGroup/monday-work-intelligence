import { todayUtc } from "@/lib/format";

const DAY_MS = 24 * 60 * 60 * 1000;

const dayDiff = (fromDate, toDate) =>
  Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / DAY_MS);

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The single definition of "needs attention", used by every page and the item panel.
 * An item qualifies when it is not Done and at least one reason applies.
 * Each reason carries a chip label (text), a chip tone and a plain sentence.
 */
export function describeAttention(item, today = todayUtc()) {
  if (!item || item.status === "Done") return { reasons: [], score: 0 };

  const reasons = [];
  let score = 0;
  const daysLeft = item.due_date ? dayDiff(today, item.due_date) : null;

  if (daysLeft !== null && daysLeft < 0) {
    const overdueDays = Math.abs(daysLeft);
    reasons.push({
      code: "overdue",
      text: `Overdue ${plural(overdueDays, "day")}`,
      sentence: `Due ${plural(overdueDays, "day")} ago and not done.`,
      tone: "overdue",
    });
    score += 50 + Math.min(overdueDays, 20);
  }

  if (item.status === "Blocked") {
    reasons.push({ code: "blocked", text: "Blocked", sentence: "Blocked and not done.", tone: "risk" });
    score += 40;
  }

  if (item.status === "Stuck") {
    reasons.push({ code: "stuck", text: "Stuck", sentence: "Stuck and not done.", tone: "risk" });
    score += 35;
  }

  if (daysLeft === 0) {
    reasons.push({ code: "due_today", text: "Due today", sentence: "Due today and not done.", tone: "neutral" });
    score += 30;
  } else if (daysLeft !== null && daysLeft > 0 && daysLeft <= 3) {
    reasons.push({
      code: "due_soon",
      text: `Due in ${plural(daysLeft, "day")}`,
      sentence: `Due in ${plural(daysLeft, "day")} and not done.`,
      tone: "neutral",
    });
    score += 15;
  }

  if (item.status === "In progress" && !String(item.owner || "").trim()) {
    reasons.push({
      code: "no_owner",
      text: "No owner",
      sentence: "In progress with no owner assigned.",
      tone: "neutral",
    });
    score += 10;
  }

  return { reasons, score };
}

export const needsAttention = (item, today = todayUtc()) => describeAttention(item, today).reasons.length > 0;

export const openItems = (items = []) => items.filter((item) => item?.status !== "Done");

/** Items that need attention, highest score first, then the earliest due date. */
export function rankAttention(items = [], today = todayUtc()) {
  return items
    .map((item) => ({ item, ...describeAttention(item, today) }))
    .filter((row) => row.reasons.length > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return String(a.item.due_date || "9999-12-31").localeCompare(String(b.item.due_date || "9999-12-31"));
    });
}

/**
 * One line per owner who has at-risk items, built from the same rules (no model call):
 * "Owner: Title (reason); Title (reason)".
 */
export function nudgeLinesByOwner(items = [], today = todayUtc()) {
  const byOwner = new Map();
  for (const row of rankAttention(items, today)) {
    const owner = String(row.item.owner || "").trim() || "Unassigned";
    const reason = row.reasons[0]?.text || "open";
    byOwner.set(owner, [...(byOwner.get(owner) || []), `${row.item.title} (${reason})`]);
  }
  return [...byOwner.entries()].map(([owner, entries]) => `${owner}: ${entries.join("; ")}`);
}

/** The nudge text an owner receives, built from the same reasons. */
export function nudgeMessage(item, reasons = []) {
  const owner = String(item?.owner || "").trim();
  const greeting = owner ? `Hi ${owner},` : "Hi team,";
  const why = reasons.length
    ? reasons
        .map((reason) => reason.text.toLowerCase())
        .join(", ")
        .replace(/, ([^,]*)$/, " and $1")
    : "still open";
  return `${greeting} ${item?.title} is ${why}. Can you share an update or flag what is in the way?`;
}