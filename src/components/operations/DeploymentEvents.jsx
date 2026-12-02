import { fmtDateTime } from "@/lib/format";

export default function DeploymentEvents({ events = [] }) {
  if (!events.length) {
    return (
      <div className="px-4 py-6 text-sm leading-relaxed text-muted-foreground">
        No deploy event has arrived yet. The GitHub workflow posts to{" "}
        <code className="text-sm">/functions/githubWebhook</code> on every push to main; a wrong or missing secret is
        refused with 401 and stored nowhere.
      </div>
    );
  }

  return (
    <div className="max-h-[60vh] overflow-auto">
      <table className="w-full min-w-[680px] text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr className="border-b border-border text-left text-sm text-muted-foreground">
            <th className="px-4 py-2.5 font-medium">sha</th>
            <th className="px-4 py-2.5 font-medium">actor</th>
            <th className="px-4 py-2.5 font-medium">message</th>
            <th className="px-4 py-2.5 font-medium">time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {events.map((event) => {
            const message = event.message || "(no commit message)";
            return (
              <tr key={event.id}>
                <td className="whitespace-nowrap px-4 py-2.5 font-mono text-sm text-muted-foreground">
                  {String(event.sha || "").slice(0, 7)}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">{event.actor || "unknown"}</td>
                <td className="px-4 py-2.5">
                  <p className="max-w-md truncate" title={message}>
                    {message}
                  </p>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">{fmtDateTime(event.received_at)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}