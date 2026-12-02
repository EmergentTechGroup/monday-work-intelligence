import { Link } from "@tanstack/react-router";
import { STATUS_CHIP, fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const REASON_TONE = {
  overdue: "border-red-200 bg-red-50 text-red-700",
  risk: "border-orange-200 bg-orange-50 text-orange-800",
  neutral: "border-border bg-muted text-muted-foreground",
};

export default function AttentionCard({ item, reasons }) {
  return (
    <Link
      to="/items/$itemId"
      params={{ itemId: item.id }}
      className="group flex flex-col rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold leading-snug group-hover:underline">{item.title}</p>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2 py-0.5 text-xs",
            STATUS_CHIP[item.status] || "border-border bg-muted text-muted-foreground",
          )}
        >
          {item.status}
        </span>
      </div>

      <dl className="mt-2 space-y-1 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Board</dt>
          <dd className="truncate text-foreground">{item.board_name || "—"}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Owner</dt>
          <dd className="truncate text-foreground">{item.owner || "Unassigned"}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Due</dt>
          <dd className="text-foreground">{fmtDate(item.due_date)}</dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {reasons.map((reason) => (
          <span
            key={reason.code}
            className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", REASON_TONE[reason.tone])}
          >
            {reason.text}
          </span>
        ))}
      </div>
    </Link>
  );
}