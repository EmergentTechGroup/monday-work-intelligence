import { fmtDateTime, fmtRelative } from "@/lib/format";

/**
 * Relative time from the newest SyncRun, with the exact time on hover.
 * Read-only: it never starts a sync.
 */
export default function LastSynced({ run, label = "Last synced" }) {
  const at = run?.finished_at || run?.started_at;
  if (!at) {
    return <span className="text-sm text-muted-foreground">No sync has run yet</span>;
  }

  return (
    <span className="text-sm text-muted-foreground" title={fmtDateTime(at)}>
      {label} {fmtRelative(at)}
    </span>
  );
}