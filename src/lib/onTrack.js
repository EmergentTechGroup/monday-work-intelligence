import { todayUtc } from "@/lib/format";

const DAY_MS = 24 * 60 * 60 * 1000;

const dayDiff = (fromDate, toDate) =>
  Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / DAY_MS);

/** The date a finished item is credited to: its source update date, else its due date. */
const finishedOn = (item) => String(item?.item_updated_at || item?.due_date || "").slice(0, 10);

const withinLastSevenDays = (date, today) => {
  if (!date || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return false;
  const diff = dayDiff(date, today);
  return diff >= 0 && diff < 7;
};

/**
 * The positive side of Today. Deliberately separate from describeAttention: nothing here
 * changes the needs-attention rule or the "N of M" headline.
 * - completed: Done, finished within the last 7 days.
 * - onSchedule: In progress, has an owner, and not past its due date.
 */
export function onTrackSummary(items = [], today = todayUtc()) {
  const completed = items.filter((item) => item?.status === "Done" && withinLastSevenDays(finishedOn(item), today));

  const onSchedule = items
    .filter((item) => {
      if (item?.status !== "In progress") return false;
      if (!String(item.owner || "").trim()) return false;
      return !item.due_date || item.due_date >= today;
    })
    .sort((a, b) => String(a.due_date || "9999-12-31").localeCompare(String(b.due_date || "9999-12-31")));

  return {
    completedCount: completed.length,
    onScheduleCount: onSchedule.length,
    completed,
    onSchedule,
  };
}