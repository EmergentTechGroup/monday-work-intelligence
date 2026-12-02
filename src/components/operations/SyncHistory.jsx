import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const OUTCOME = {
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  partial: "bg-amber-50 text-amber-800 border-amber-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  blocked: "bg-slate-50 text-slate-700 border-slate-200",
};

export default function SyncHistory({ runs }) {
  if (!runs.length) {
    return (
      <p className="px-4 py-6 text-sm text-muted-foreground">
        No sync has been attempted yet. Run one above to record the first row.
      </p>
    );
  }

  return (
    <div className="max-h-[60vh] overflow-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr className="border-b border-border text-left text-sm text-muted-foreground">
            <th className="px-4 py-2.5 font-medium">Started</th>
            <th className="px-4 py-2.5 font-medium">Outcome</th>
            <th className="px-4 py-2.5 font-medium">Inserted</th>
            <th className="px-4 py-2.5 font-medium">Updated</th>
            <th className="px-4 py-2.5 font-medium">Skipped</th>
            <th className="px-4 py-2.5 font-medium">Error</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.id} className="border-b border-border/60 align-top last:border-0">
              <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{fmtDateTime(run.started_at)}</td>
              <td className="px-4 py-2.5">
                <span className={cn("whitespace-nowrap rounded-full border px-2 py-0.5 text-sm", OUTCOME[run.outcome] || "")}>
                  {run.outcome}
                </span>
              </td>
              <td className="px-4 py-2.5 tabular-nums">{run.inserted ?? 0}</td>
              <td className="px-4 py-2.5 tabular-nums">{run.updated ?? 0}</td>
              <td className="px-4 py-2.5 tabular-nums">{run.skipped ?? 0}</td>
              <td className="max-w-[280px] px-4 py-2.5">
                <p className="font-medium">{run.error_category || "none"}</p>
                {run.error_summary ? (
                  <p className="mt-0.5 break-words text-muted-foreground">{run.error_summary}</p>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}