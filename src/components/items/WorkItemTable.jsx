import { STATUS_CHIP, fmtDate, fmtDateTime, isOverdue } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function WorkItemTable({ items, onOpen }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-2 font-medium">Item</th>
            <th className="px-4 py-2 font-medium">Board</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 font-medium">Owner</th>
            <th className="px-4 py-2 font-medium">Due</th>
            <th className="px-4 py-2 font-medium">Updated</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.id}
              onClick={() => onOpen(item)}
              className="cursor-pointer border-b border-border/60 last:border-0 hover:bg-secondary/40"
            >
              <td className="px-4 py-2.5">
                <button type="button" onClick={() => onOpen(item)} className="text-left font-medium hover:underline">
                  {item.title}
                </button>
                {item.priority ? (
                  <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                    {item.priority}
                  </span>
                ) : null}
              </td>
              <td className="px-4 py-2.5 text-muted-foreground">{item.board_name}</td>
              <td className="px-4 py-2.5">
                <span className={cn("rounded-full border px-2 py-0.5 text-xs", STATUS_CHIP[item.status] || "")}>
                  {item.status}
                </span>
              </td>
              <td className="px-4 py-2.5">{item.owner || <span className="text-muted-foreground">Unassigned</span>}</td>
              <td className="px-4 py-2.5">
                <span className={isOverdue(item) ? "font-medium text-red-600" : "text-muted-foreground"}>
                  {fmtDate(item.due_date)}
                </span>
              </td>
              <td className="px-4 py-2.5 text-xs text-muted-foreground">{fmtDateTime(item.item_updated_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}