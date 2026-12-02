import { STATUS_DOT } from "@/lib/format";

export default function StatusBars({ items }) {
  const total = items.length || 1;
  const counts = items.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);

  if (!rows.length)
    return <p className="text-sm text-muted-foreground">No records to summarise. Run a sync to load your work items.</p>;

  return (
    <ul className="space-y-2.5">
      {rows.map(([status, count]) => (
        <li key={status} className="flex items-center gap-3">
          <span className="w-24 shrink-0 truncate text-sm text-muted-foreground">{status}</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <span
              className={`block h-full rounded-full ${STATUS_DOT[status] || "bg-slate-400"}`}
              style={{ width: `${(count / total) * 100}%` }}
            />
          </span>
          <span className="w-6 text-right text-sm font-medium tabular-nums">{count}</span>
        </li>
      ))}
    </ul>
  );
}