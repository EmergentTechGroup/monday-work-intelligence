import { cn } from "@/lib/utils";

const UNASSIGNED = "Unassigned";
const LIMIT = 5;

export default function OwnerList({ items }) {
  const owners = new Map();

  items.forEach((item) => {
    if (item.status === "Done") return;
    const name = String(item.owner || "").trim() || UNASSIGNED;
    const row = owners.get(name) || { name, open: 0, atRisk: 0 };
    row.open += 1;
    if (item.status === "Blocked" || item.status === "Stuck") row.atRisk += 1;
    owners.set(name, row);
  });

  const rows = [...owners.values()]
    .sort((a, b) => b.open - a.open || a.name.localeCompare(b.name))
    .slice(0, LIMIT);

  if (!rows.length) {
    return (
      <p className="px-4 py-6 text-sm text-muted-foreground">
        No open items to summarise. Run a sync to bring the boards in.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {rows.map((row) => (
        <li key={row.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
          <span className="truncate">{row.name}</span>
          <span className="flex shrink-0 items-center gap-2 text-sm">
            <span className="rounded-full bg-secondary px-2 py-0.5 font-medium tabular-nums text-foreground">
              {row.open} open
            </span>
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 tabular-nums",
                row.atRisk
                  ? "border-orange-200 bg-orange-50 font-medium text-orange-800"
                  : "border-border bg-muted text-muted-foreground",
              )}
            >
              {row.atRisk} at risk
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}