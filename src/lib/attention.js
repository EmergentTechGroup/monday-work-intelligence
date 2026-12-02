import { todayUtc } from "@/lib/format";

const DAY_MS = 24 * 60 * 60 * 1000;

const dayDiff = (fromDate, toDate) =>
  Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / DAY_MS);

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The single definition of "needs attention", used by every page.
 * An item qualifies when it is not Done and at least one reason applies.
 * Returns { reasons, score }; each reason carries its chip tone.
 */
export function describeAttention(item, today = todayUtc()) {
  if (!item || item.status === "Done") return { reasons: [], score: 0 };

  const reasons = [];
  let score = 0;
  const daysLeft = item.due_date ? dayDiff(today, item.due_date) : null;

  if (daysLeft !== null && daysLeft < 0) {
    const overdueDays = Math.abs(daysLeft);
    reasons.push({ code: "overdue", text: `Overdue ${plural(overdueDays, "day")}`, tone: "overdue" });
    score += 50 + Math.min(overdueDays, 20);
  }

  if (item.status === "Blocked") {
    reasons.push({ code: "blocked", text: "Blocked", tone: "risk" });
    score += 40;
  }

  if (item.status === "Stuck") {
    reasons.push({ code: "stuck", text: "Stuck", tone: "risk" });
    score += 35;
  }

  if (daysLeft === 0) {
    reasons.push({ code: "due_today", text: "Due today", tone: "neutral" });
    score += 30;
  } else if (daysLeft !== null && daysLeft > 0 && daysLeft <= 3) {
    reasons.push({ code: "due_soon", text: `Due in ${plural(daysLeft, "day")}`, tone: "neutral" });
    score += 15;
  }

  if (item.status === "In progress" && !String(item.owner || "").trim()) {
    reasons.push({ code: "no_owner", text: "No owner", tone: "neutral" });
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