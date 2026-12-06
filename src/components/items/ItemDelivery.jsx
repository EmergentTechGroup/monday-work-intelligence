import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { fmtDateTime } from "@/lib/format";

export default function ItemDelivery({ item }) {
  const { data: events = [], isLoading } = useQuery({
    queryKey: ["deployment-events", "item-panel"],
    queryFn: async () => {
      const page = await base44.entities.DeploymentEvent.list({ limit: 50, sort: "-received_at" });
      return page?.items ?? [];
    },
  });

  const externalId = String(item.external_id || "").toLowerCase();
  const title = String(item.title || "").toLowerCase();

  const named = events.filter((event) => {
    const message = String(event.message || "").toLowerCase();
    return (externalId && message.includes(externalId)) || (title && message.includes(title));
  });
  // A publish row names no item, so the newest one rides along as app-level delivery context.
  const published = events.filter((event) => String(event.sha || "").startsWith("publish-")).slice(0, 1);
  const matches = [...named, ...published].slice(0, 3);

  if (isLoading) {
    return <p className="mt-2 text-sm text-muted-foreground">Checking recent deploys…</p>;
  }

  if (!matches.length) {
    return (
      <p className="mt-2 text-sm text-muted-foreground">
        No recent deploys mention this item. Mention the item name in a commit message to link it.
      </p>
    );
  }

  return (
    <ul className="mt-2 space-y-2">
      {matches.map((event) => (
        <li key={event.id} className="rounded-md border border-border bg-muted/40 p-2.5">
          <p className="text-sm">{event.message || "(no commit message)"}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <span className="font-mono">{String(event.sha || "").slice(0, 7)}</span>
            <span>by {event.actor || "unknown"}</span>
            <span>{fmtDateTime(event.received_at)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}