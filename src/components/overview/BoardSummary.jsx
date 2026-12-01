import { Link } from "@tanstack/react-router";

export default function BoardSummary({ boards, items }) {
  if (!boards.length) {
    return <p className="text-sm text-muted-foreground">No boards visible to your account.</p>;
  }

  return (
    <ul className="divide-y divide-border">
      {boards.map((board) => {
        const count = items.filter((item) => item.board_name === board.name).length;
        return (
          <li key={board.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <Link
              to="/items"
              search={{ board: board.name }}
              className="truncate hover:underline"
              title={`Filter work items to ${board.name}`}
            >
              {board.name}
            </Link>
            <span className="flex shrink-0 items-center gap-2">
              <span
                className={`rounded-full border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                  board.data_source === "monday_live"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {board.data_source === "monday_live" ? "live" : "sample"}
              </span>
              <span className="w-6 rounded-full bg-secondary px-2 py-0.5 text-center text-xs font-medium tabular-nums">
                {count}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}