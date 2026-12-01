import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import SourceBadge from "@/components/SourceBadge";
import { STATUS_CHIP, fmtDate, fmtDateTime, isOverdue } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/items_/$itemId")({
  head: () => ({ meta: [{ title: "Work item · Monday Work Intelligence" }] }),
  component: WorkItemDetail,
});

function WorkItemDetail() {
  const { itemId } = Route.useParams();
  const { data: item, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["work-item", itemId],
    queryFn: () => base44.entities.WorkItem.get(itemId),
    retry: false,
  });

  if (isLoading) {
    return <div className="h-64 animate-pulse rounded-lg border border-border bg-card" />;
  }

  if (isError || !item) {
    return (
      <div className="rounded-lg border border-border bg-card p-6">
        <p className="text-sm font-medium">This item is not available to you</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {error?.status === 404
            ? "It does not exist, or your account is not allowed to read it."
            : error?.message || "The request failed."}
        </p>
        <div className="mt-3 flex gap-2">
          <button onClick={() => refetch()} className="rounded-md border border-border px-2.5 py-1 text-xs hover:bg-secondary">
            Try again
          </button>
          <Link to="/items" className="rounded-md border border-border px-2.5 py-1 text-xs hover:bg-secondary">
            Back to work items
          </Link>
        </div>
      </div>
    );
  }

  const fields = [
    ["Board", item.board_name],
    ["Status", item.status],
    ["Priority", item.priority || "—"],
    ["Owner", item.owner || "Unassigned"],
    ["Group", item.group_name || "—"],
    ["Due date", fmtDate(item.due_date)],
    ["Last updated (source)", fmtDateTime(item.item_updated_at)],
    ["External item id", item.external_id],
    ["Data source", item.data_source === "monday_live" ? "Monday.com (live sync)" : "Synthetic sample data"],
  ];

  return (
    <div className="space-y-4">
      <Link to="/items" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Work items
      </Link>

      <div className="rounded-lg border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{item.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{item.board_name}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("rounded-full border px-2 py-0.5 text-xs", STATUS_CHIP[item.status] || "")}>
              {item.status}
            </span>
            {isOverdue(item) ? (
              <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                overdue
              </span>
            ) : null}
            <SourceBadge mode={item.data_source === "monday_live" ? "live" : "demo"} />
          </div>
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label} className="border-b border-border/60 pb-2">
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-sm">{value}</dd>
            </div>
          ))}
        </dl>

        {item.notes ? (
          <div className="mt-4 rounded-md bg-muted/60 p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Notes</p>
            <p className="mt-1 text-sm">{item.notes}</p>
          </div>
        ) : null}

        <p className="mt-5 text-xs text-muted-foreground">
          Read-only: this app never writes back to Monday.com. Only the fields this app stores are shown.
        </p>
      </div>
    </div>
  );
}