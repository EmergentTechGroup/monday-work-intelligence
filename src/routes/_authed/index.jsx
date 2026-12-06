import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CalendarClock, FolderKanban, Inbox, ListChecks, ShieldAlert } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import EmptyState from "@/components/states/EmptyState";
import ErrorState from "@/components/states/ErrorState";
import SourceBadge from "@/components/SourceBadge";
import ConnectionHealth from "@/components/overview/ConnectionHealth";
import StatusBars from "@/components/overview/StatusBars";
import BoardTable from "@/components/overview/BoardTable";
import OwnerList from "@/components/overview/OwnerList";
import RecentItems from "@/components/overview/RecentItems";
import WhatThisAppDoes from "@/components/overview/WhatThisAppDoes";
import { useSourceMode } from "@/lib/useSourceMode";
import { needsAttention } from "@/lib/attention";
import { fmtDateTime, isOverdue } from "@/lib/format";

export const Route = createFileRoute("/_authed/")({
  head: () => ({
    meta: [
      { title: "Overview · Monday Work Intelligence" },
      { name: "description", content: "Project work items, status breakdown and sync state at a glance." },
    ],
  }),
  component: Overview,
});

function Overview() {
  const { boards, mode, mixed, isLoading: boardsLoading } = useSourceMode();

  const itemsQuery = useQuery({
    queryKey: ["work-items", "overview"],
    queryFn: async () => {
      const page = await base44.entities.WorkItem.list({ limit: 500, sort: "-item_updated_at" });
      return page?.items ?? [];
    },
  });
  const items = itemsQuery.data ?? [];
  const isLoading = itemsQuery.isLoading;

  const { data: lastSync } = useQuery({
    queryKey: ["sync-runs", "latest"],
    queryFn: async () => {
      const page = await base44.entities.SyncRun.list({ limit: 1, sort: "-started_at" });
      return page?.items?.[0] ?? null;
    },
  });

  const total = items.length;
  const inProgress = items.filter((i) => i.status === "In progress").length;
  const overdue = items.filter((i) => isOverdue(i)).length;
  const liveCount = items.filter((i) => i.data_source === "monday_live").length;
  const attentionCount = items.filter((item) => needsAttention(item)).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        subtitle="Monday Work Intelligence turns your monday.com boards into clear answers: see what is happening, ask about it, and act on what needs attention."
        actions={
          <>
            <SourceBadge mode={mode} loading={boardsLoading} detail={mixed ? "mixed sources" : undefined} />
            <p className="text-sm text-muted-foreground">
              {lastSync
                ? `Last sync: ${lastSync.outcome} · ${fmtDateTime(lastSync.finished_at || lastSync.started_at)}`
                : "No sync has run yet"}
            </p>
          </>
        }
      />

      <WhatThisAppDoes />

      {itemsQuery.isError ? (
        <ErrorState
          title="Could not load your work items"
          message={itemsQuery.error?.message || "The data request failed."}
          onRetry={() => itemsQuery.refetch()}
        />
      ) : isLoading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border border-border bg-card" />
          ))}
        </div>
      ) : total === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={Inbox}
            title="No work items are visible to your account"
            message="An admin can run a sync to pull your monday.com boards in."
            action={
              <Link
                to="/operations"
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-secondary"
              >
                Open Integrations &amp; operations
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatCard label="Visible work items" value={total} hint={`${boards.length} boards`} icon={ListChecks} />
            <StatCard label="In progress" value={inProgress} hint="Currently being worked" icon={CalendarClock} />
            <StatCard
              label="Overdue"
              value={overdue}
              hint="Past due, not done"
              icon={AlertTriangle}
              tone={overdue ? "danger" : "good"}
            />
            <Link to="/today" className="block rounded-lg transition-shadow hover:shadow-sm">
              <StatCard
                label="Needs attention"
                value={attentionCount}
                hint="Open the Today list"
                icon={ShieldAlert}
                tone={attentionCount ? "default" : "ink"}
              />
            </Link>
            <StatCard label="Boards" value={boards.length} hint={`${liveCount} live-sourced items`} icon={FolderKanban} />
          </div>

          <section className="rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">By board</h2>
              <span className="text-sm text-muted-foreground">Open items only</span>
            </div>
            <BoardTable boards={boards} items={items} />
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-lg border border-border bg-card p-4">
              <h2 className="mb-3 text-sm font-semibold">Items by status</h2>
              <StatusBars items={items} />
              <p className="mt-3 border-t border-border pt-3 text-sm text-muted-foreground">
                Blocked and Stuck count as at risk.
              </p>
            </section>
            <section className="rounded-lg border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-sm font-semibold">By owner</h2>
                <span className="text-sm text-muted-foreground">Top 5 by open items</span>
              </div>
              <OwnerList items={items} />
            </section>
          </div>

          <section className="rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">Recently updated</h2>
              <span className="text-sm text-muted-foreground">Newest first</span>
            </div>
            <RecentItems items={items} />
          </section>
        </>
      )}

      <ConnectionHealth lastSync={lastSync} />
    </div>
  );
}