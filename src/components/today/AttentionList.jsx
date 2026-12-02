import { useState } from "react";
import AttentionCard from "@/components/today/AttentionCard";

const PREVIEW_COUNT = 8;

export default function AttentionList({ rows, onOpen }) {
  const [expanded, setExpanded] = useState(false);

  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
        Nothing needs attention. Your boards are on track.
      </p>
    );
  }

  const visible = expanded ? rows : rows.slice(0, PREVIEW_COUNT);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((row) => (
          <AttentionCard key={row.item.id} item={row.item} reasons={row.reasons} onOpen={onOpen} />
        ))}
      </div>
      {rows.length > PREVIEW_COUNT ? (
        <button
          onClick={() => setExpanded((value) => !value)}
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {expanded ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      ) : null}
    </div>
  );
}