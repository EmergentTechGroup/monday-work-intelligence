import { cn } from "@/lib/utils";

const LABELS = {
  overdue: "Overdue",
  blocked: "Blocked",
  stuck: "Stuck",
  due_today: "Due today",
  due_soon: "Due within 3 days",
  no_owner: "No owner",
};

const TONES = {
  overdue: "border-red-200 bg-red-50 text-red-700",
  blocked: "border-red-200 bg-red-50 text-red-700",
  stuck: "border-orange-200 bg-orange-50 text-orange-800",
  due_today: "border-amber-200 bg-amber-50 text-amber-800",
  due_soon: "border-amber-200 bg-amber-50 text-amber-800",
  no_owner: "border-border bg-secondary text-muted-foreground",
};

/** How many items carry each reason, from the rows the Today list already ranked. */
export function reasonCounts(rows = []) {
  const counts = {};
  for (const row of rows) {
    for (const reason of row.reasons || []) {
      counts[reason.code] = (counts[reason.code] || 0) + 1;
    }
  }
  return counts;
}

export default function AttentionSummary({ rows = [] }) {
  const counts = reasonCounts(rows);
  const top = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  if (!top.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Nothing is overdue, blocked or stuck, and every open item has an owner and time left.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {top.map(([code, count]) => (
        <span
          key={code}
          className={cn("rounded-full border px-2 py-0.5 text-sm font-medium", TONES[code] || TONES.no_owner)}
        >
          {LABELS[code] || code} <span className="tabular-nums">{count}</span>
        </span>
      ))}
    </div>
  );
}