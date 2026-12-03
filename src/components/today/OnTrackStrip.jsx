import { CheckCircle2, Clock } from "lucide-react";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const DOT = {
  onSchedule: "bg-amber-500",
  completed: "bg-emerald-500",
};

export default function OnTrackStrip({ summary, onOpen }) {
  const { completedCount, onScheduleCount, onSchedule, completed } = summary;
  const kind = onSchedule.length ? "onSchedule" : "completed";
  const rows = (kind === "onSchedule" ? onSchedule : completed).slice(0, 4);

  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Completed in last 7 days
          <span className="tabular-nums">{completedCount}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-sm font-medium text-amber-800">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          In progress &amp; on schedule
          <span className="tabular-nums">{onScheduleCount}</span>
        </span>
        {rows.length ? (
          <span className="ml-auto text-sm text-muted-foreground">
            {kind === "onSchedule" ? "Closest to done" : "Recently finished"}
          </span>
        ) : null}
      </div>

      {rows.length ? (
        <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {rows.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onOpen(item)}
                className="flex w-full items-center gap-2 rounded py-0.5 text-left text-sm hover:text-primary"
              >
                <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", DOT[kind])} aria-hidden="true" />
                <span className="truncate font-medium">{item.title}</span>
                <span className="ml-auto shrink-0 text-muted-foreground">
                  {item.owner || "Unassigned"}
                  {item.due_date ? ` · ${fmtDate(item.due_date)}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-sm text-muted-foreground">
          Nothing finished in the last 7 days and nothing in progress on schedule.
        </p>
      )}
    </div>
  );
}