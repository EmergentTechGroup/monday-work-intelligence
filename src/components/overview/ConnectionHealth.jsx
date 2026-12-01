import { fmtDateTime } from "@/lib/format";

const TONES = {
  good: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warn: "border-amber-200 bg-amber-50 text-amber-800",
  bad: "border-red-200 bg-red-50 text-red-700",
  muted: "border-border bg-secondary text-muted-foreground",
};

/** Monday's state comes from the latest sync run, so the summary cannot disagree with what happened. */
function mondayState(lastSync) {
  if (!lastSync) return { label: "no sync yet", tone: "muted" };
  const at = fmtDateTime(lastSync.finished_at || lastSync.started_at);
  if (lastSync.outcome === "success") return { label: `live · success ${at}`, tone: "good" };
  if (lastSync.outcome === "partial") return { label: `live · partial ${at}`, tone: "warn" };
  if (lastSync.outcome === "blocked") return { label: "blocked · no token", tone: "bad" };
  return { label: `${lastSync.outcome} · ${at}`, tone: "bad" };
}

export default function ConnectionHealth({ lastSync }) {
  const rows = [
    { service: "Monday.com", ...mondayState(lastSync) },
    { service: "Open-Meteo", label: "on demand · see panel", tone: "good" },
    { service: "Work agent", label: "read-only · see evaluation", tone: "warn" },
  ];

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Connection health</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Monday.com reflects the latest recorded sync run, not a setting. Full detail, including what still needs a manual
        step, lives in Integrations &amp; operations.
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {rows.map((row) => (
          <li key={row.service} className="flex items-center justify-between gap-2">
            <span>{row.service}</span>
            <span className={`rounded-full border px-2 py-0.5 text-xs ${TONES[row.tone]}`}>{row.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}