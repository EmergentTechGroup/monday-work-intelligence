import { Link } from "@tanstack/react-router";
import { fmtDateTime, isOverdue } from "@/lib/format";
import { cn } from "@/lib/utils";

const isAtRisk = (item) => item.status === "Blocked" || item.status === "Stuck";

function buildRows(boards, items) {
  const rows = new Map();

  const ensure = (name, lastSynced) => {
    if (!rows.has(name)) rows.set(name, { name, open: 0, overdue: 0, atRisk: 0, lastSynced: lastSynced || null });
    const row = rows.get(name);
    if (lastSynced && !row.lastSynced) row.lastSynced = lastSynced;
    return row;
  };

  boards.forEach((board) => ensure(board.name, board.last_synced_at));

  items.forEach((item) => {
    if (item.status === "Done") return;
    const row = ensure(item.board_name || "No board", null);
    row.open += 1;
    if (isOverdue(item)) row.overdue += 1;
    if (isAtRisk(item)) row.atRisk += 1;
  });

  return [...rows.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name));
}

export default function BoardTable({ boards, items }) {
  const rows = buildRows(boards, items);

  if (!rows.length) {
    return <p className="px-4 py-4 text-sm text-muted-foreground">No boards visible to your account.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] border-collapse text-left">
        <thead>
          <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-2 font-medium">Board</th>
            <th className="px-4 py-2 text-right font-medium">Open</th>
            <th className="px-4 py-2 text-right font-medium">Overdue</th>
            <th className="px-4 py-2 text-right font-medium">At risk</th>
            <th className="px-4 py-2 font-medium">Last synced</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr key={row.name}>
              <td className="px-4 py-2.5 text-sm">
                <Link
                  to="/items"
                  search={{ board: row.name }}
                  title={`Filter work items to ${row.name}`}
                  className="hover:underline"
                >
                  {row.name}
                </Link>
              </td>
              <td className="px-4 py-2.5 text-right text-sm tabular-nums">{row.open}</td>
              <td
                className={cn(
                  "px-4 py-2.5 text-right text-sm tabular-nums",
                  row.overdue ? "font-medium text-red-600" : "text-muted-foreground",
                )}
              >
                {row.overdue}
              </td>
              <td
                className={cn(
                  "px-4 py-2.5 text-right text-sm tabular-nums",
                  row.atRisk ? "font-medium text-orange-700" : "text-muted-foreground",
                )}
              >
                {row.atRisk}
              </td>
              <td className="px-4 py-2.5 text-xs text-muted-foreground">
                {row.lastSynced ? fmtDateTime(row.lastSynced) : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}