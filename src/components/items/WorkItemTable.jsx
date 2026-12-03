import { OVERDUE_CHIP, STATUS_CHIP, fmtDate, fmtDateTime, isOverdue } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function WorkItemTable({ items, onOpen }) {
  return (
    <div className="max-h-[70vh] overflow-auto">
      <table className="w-full min-w-[760px] border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr className="border-b border-border text-left text-sm text-muted-foreground">
            <th className="px-4 py-2.5 font-medium">Item</th>
            <th className="px-4 py-2.5 font-medium">Board</th>
            <th className="px-4 py-2.5 font-medium">Status</th>
            <th className="px-4 py-2.5 font-medium">Owner</th>
            <th className="px-4 py-2.5 font-medium">Due</th>
            <th className="px-4 py-2.5 font-medium">Updated</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.id}
              onClick={() => onOpen(item)}
              className="cursor-pointer border-b border-border/60 last:border-0 hover:bg-secondary/40"
            >
              <td className="min-w-[220px] px-4 py-2.5">
                <button type="button" onClick={() => onOpen(item)} className="text-left font-medium hover:underline">
                  {item.title}
                </button>
                {item.priority ? (
                  <span className="ml-2 rounded border border-border bg-secondary px-1.5 py-0.5 text-sm text-muted-foreground">
                    {item.priority}
                  </span>
                ) : null}
              </td>
              <td className="px-4 py-2.5 text-muted-foreground">{item.board_name}</td>
              <td className="px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={cn("whitespace-nowrap rounded-full border px-2 py-0.5 text-sm", STATUS_CHIP[item.status] || "")}>
                    {item.status}
                  </span>
                  {isOverdue(item) ? (
                    <span className={cn("whitespace-nowrap rounded-full border px-2 py-0.5 text-sm", OVERDUE_CHIP)}>
                      Overdue
                    </span>
                  ) : null}
                </div>
              </td>
              <td className="px-4 py-2.5">{item.owner || <span className="text-muted-foreground">Unassigned</span>}</td>
              <td className="whitespace-nowrap px-4 py-2.5">
                <span className={isOverdue(item) ? "font-medium text-red-700" : "text-muted-foreground"}>
                  {fmtDate(item.due_date)}
                </span>
              </td>
              <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{fmtDateTime(item.item_updated_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}