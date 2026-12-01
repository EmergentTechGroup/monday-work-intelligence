import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const OUTCOME = {
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  partial: "bg-amber-50 text-amber-800 border-amber-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  blocked: "bg-slate-50 text-slate-600 border-slate-200",
};

export default function SyncHistory({ runs }) {
  if (!runs.length) {
    return <p className="p-4 text-sm text-muted-foreground">No sync has been attempted yet.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-2 font-medium">Started</th>
            <th className="px-4 py-2 font-medium">Outcome</th>
            <th className="px-4 py-2 font-medium">Inserted</th>
            <th className="px-4 py-2 font-medium">Updated</th>
            <th className="px-4 py-2 font-medium">Skipped</th>
            <th className="px-4 py-2 font-medium">Error</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.id} className="border-b border-border/60 align-top last:border-0">
              <td className="px-4 py-2.5 whitespace-nowrap text-xs text-muted-foreground">
                {fmtDateTime(run.started_at)}
              </td>
              <td className="px-4 py-2.5">
                <span className={cn("rounded-full border px-2 py-0.5 text-xs", OUTCOME[run.outcome] || "")}>
                  {run.outcome}
                </span>
              </td>
              <td className="px-4 py-2.5 tabular-nums">{run.inserted ?? 0}</td>
              <td className="px-4 py-2.5 tabular-nums">{run.updated ?? 0}</td>
              <td className="px-4 py-2.5 tabular-nums">{run.skipped ?? 0}</td>
              <td className="max-w-[280px] px-4 py-2.5 text-xs">
                <p className="font-medium">{run.error_category || "none"}</p>
                {run.error_summary ? <p className="mt-0.5 text-muted-foreground">{run.error_summary}</p> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}