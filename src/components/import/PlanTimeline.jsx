import { fmtDate } from "@/lib/format";

const DAY_MS = 24 * 60 * 60 * 1000;

const toTime = (value) => {
  if (!value) return null;
  const time = Date.parse(`${String(value).slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(time) ? time : null;
};

/**
 * A milestone timeline across the plan's own date range. Each row is a marker at its due date,
 * drawn from the plan start (or the earliest due date) so relative timing is readable at a glance.
 */
export default function PlanTimeline({ rows, plan }) {
  const dated = rows
    .map((row, index) => ({ index, name: row.name || `Row ${index + 1}`, time: toTime(row.due_date) }))
    .filter((entry) => entry.time !== null);

  if (!dated.length) {
    return <p className="text-sm text-muted-foreground">Add a due date to a row to see the timeline.</p>;
  }

  const times = dated.map((entry) => entry.time);
  const start = toTime(plan?.start_date) ?? Math.min(...times);
  const end = Math.max(...times, toTime(plan?.end_date) ?? Math.min(...times));
  const span = Math.max(end - start, DAY_MS);
  const position = (time) => Math.min(100, Math.max(0, ((time - start) / span) * 100));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{fmtDate(new Date(start).toISOString().slice(0, 10))}</span>
        <span>{fmtDate(new Date(end).toISOString().slice(0, 10))}</span>
      </div>
      <div className="space-y-1.5">
        {dated.map((entry) => (
          <div key={entry.index} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] items-center gap-3">
            <span className="truncate text-sm text-foreground" title={entry.name}>
              {entry.name}
            </span>
            <div className="relative h-2 rounded-full bg-muted">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-primary/30"
                style={{ width: `${position(entry.time)}%` }}
              />
              <span
                className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
                style={{ left: `${position(entry.time)}%` }}
                title={fmtDate(new Date(entry.time).toISOString().slice(0, 10))}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}