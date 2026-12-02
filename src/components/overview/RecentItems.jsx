import { Link } from "@tanstack/react-router";
import { STATUS_CHIP, fmtDateTime, isOverdue } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function RecentItems({ items }) {
  const recent = [...items].sort((a, b) => (a.item_updated_at < b.item_updated_at ? 1 : -1)).slice(0, 6);

  if (!recent.length) return <p className="px-4 py-4 text-sm text-muted-foreground">No work items yet.</p>;

  return (
    <ul className="divide-y divide-border">
      {recent.map((item) => (
        <li key={item.id} className="px-4 py-3">
          <Link
            to="/items/$itemId"
            params={{ itemId: item.id }}
            className="group flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            <span className="text-sm font-medium group-hover:underline">{item.title}</span>
            <span className="text-sm text-muted-foreground">{item.board_name}</span>
            {isOverdue(item) ? (
              <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-sm font-medium text-red-700">
                Overdue
              </span>
            ) : null}
            <span className="ml-auto text-sm text-muted-foreground">{item.owner || "Unassigned"}</span>
            <span className={cn("rounded-full border px-2 py-0.5 text-sm", STATUS_CHIP[item.status] || "")}>
              {item.status}
            </span>
            <span className="w-full text-sm text-muted-foreground sm:w-auto">
              updated {fmtDateTime(item.item_updated_at)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}