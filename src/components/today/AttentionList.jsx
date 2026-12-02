import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import AttentionCard from "@/components/today/AttentionCard";
import EmptyState from "@/components/states/EmptyState";

const PREVIEW_COUNT = 8;

export default function AttentionList({ rows, onOpen }) {
  const [expanded, setExpanded] = useState(false);

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card">
        <EmptyState
          icon={CheckCircle2}
          title="Nothing needs attention. Your boards are on track."
          message="Items appear here when they are overdue, blocked, stuck, due within three days, or in progress without an owner."
          action={
            <Link
              to="/items"
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-secondary"
            >
              Browse work items
            </Link>
          }
        />
      </div>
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