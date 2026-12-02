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
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-2 font-medium">sha</th>
            <th className="px-4 py-2 font-medium">actor</th>
            <th className="px-4 py-2 font-medium">message</th>
            <th className="px-4 py-2 font-medium">time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {events.map((event) => {
            const message = event.message || "(no commit message)";
            return (
              <tr key={event.id}>
                <td className="whitespace-nowrap px-4 py-2 font-mono text-xs text-muted-foreground">
                  {String(event.sha || "").slice(0, 7)}
                </td>
                <td className="whitespace-nowrap px-4 py-2 text-xs">{event.actor || "unknown"}</td>
                <td className="px-4 py-2">
                  <p className="max-w-md truncate" title={message}>
                    {message}
                  </p>
                </td>
                <td className="whitespace-nowrap px-4 py-2 text-xs text-muted-foreground">
                  {fmtDateTime(event.received_at)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}