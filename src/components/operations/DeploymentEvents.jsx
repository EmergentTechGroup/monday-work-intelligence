import { fmtDateTime } from "@/lib/format";

export default function DeploymentEvents({ events = [] }) {
  if (!events.length) {
    return (
      <div className="px-4 py-6 text-sm text-muted-foreground">
        No deploy event has arrived yet. The GitHub workflow posts to{" "}
        <code className="text-xs">/functions/githubWebhook</code> on every push to main; a wrong or missing secret is refused
        with 401 and stored nowhere.
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {events.map((event) => (
        <li key={event.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{event.message || "(no commit message)"}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span>{event.repo}</span>
              <span className="font-mono">{String(event.sha || "").slice(0, 7)}</span>
              <span>by {event.actor || "unknown"}</span>
            </p>
          </div>
          <span className="text-xs text-muted-foreground">{fmtDateTime(event.received_at)}</span>
        </li>
      ))}
    </ul>
  );
}