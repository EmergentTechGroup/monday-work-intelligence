import StateChip from "@/components/operations/StateChip";
import { fmtDateTime } from "@/lib/format";

export default function ServiceCard({ record, override }) {
  const state = override?.state || record.state;
  const detail = override?.detail || record.state_detail;

  return (
    <article className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">{record.service}</h3>
          <p className="text-xs capitalize text-muted-foreground">{record.category?.replace(/_/g, " ")}</p>
        </div>
        <StateChip state={state} />
      </div>

      <p className="mt-2 text-sm text-muted-foreground">{detail}</p>

      <dl className="mt-3 space-y-1.5 text-xs">
        <div className="flex gap-2">
          <dt className="w-28 shrink-0 text-muted-foreground">Credential</dt>
          <dd>{record.credential_location}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-28 shrink-0 text-muted-foreground">Manual step</dt>
          <dd>{record.manual_step}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-28 shrink-0 text-muted-foreground">Next diagnostic</dt>
          <dd>{record.next_step}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-28 shrink-0 text-muted-foreground">Documented</dt>
          <dd>{fmtDateTime(record.last_verified_at)}</dd>
        </div>
      </dl>
    </article>
  );
}