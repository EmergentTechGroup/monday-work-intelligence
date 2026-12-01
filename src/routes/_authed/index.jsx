import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CalendarClock, FolderKanban, ListChecks } from "lucide-react";
import { base44 } from "@/api/base44Client";
import StatCard from "@/components/StatCard";
import SourceBadge from "@/components/SourceBadge";
import WeatherPanel from "@/components/WeatherPanel";
import StatusBars from "@/components/overview/StatusBars";
import BoardSummary from "@/components/overview/BoardSummary";
import RecentItems from "@/components/overview/RecentItems";
import { useSourceMode } from "@/lib/useSourceMode";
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
  const { boards, mode, mixed } = useSourceMode();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["work-items", "overview"],
    queryFn: async () => {
      const page = await base44.entities.WorkItem.list({ limit: 500, sort: "-item_updated_at" });
      return page?.items ?? [];
    },
  });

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Work sourced from Monday.com boards. Every number below is computed from the records this view can read.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <SourceBadge mode={mode} detail={mixed ? `${liveCount} live / ${total - liveCount} demo` : undefined} />
          <p className="text-xs text-muted-foreground">
            {lastSync
              ? `Last sync: ${lastSync.outcome} · ${fmtDateTime(lastSync.finished_at || lastSync.started_at)}`
              : "No sync has run yet"}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border border-border bg-card" />
          ))}
        </div>
      ) : total === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm font-medium">No work items are visible to your account</p>
          <p className="mt-1 text-sm text-muted-foreground">
            This is the empty state. An admin can seed demo data or run a Monday.com sync.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Visible work items" value={total} hint={`${boards.length} boards`} icon={ListChecks} />
            <StatCard label="In progress" value={inProgress} hint="Currently being worked" icon={CalendarClock} />
            <StatCard
              label="Overdue"
              value={overdue}
              hint="Past due, not done"
              icon={AlertTriangle}
              tone={overdue ? "danger" : "good"}
            />
            <StatCard label="Boards" value={boards.length} hint={`${liveCount} live-sourced items`} icon={FolderKanban} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-lg border border-border bg-card p-4">
              <h2 className="mb-3 text-sm font-semibold">Items by status</h2>
              <StatusBars items={items} />
            </section>
            <section className="rounded-lg border border-border bg-card p-4">
              <h2 className="mb-3 text-sm font-semibold">Items by board</h2>
              <BoardSummary boards={boards} items={items} />
            </section>
          </div>

          <section className="rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">Recently updated</h2>
              <span className="text-xs text-muted-foreground">Newest first</span>
            </div>
            <RecentItems items={items} />
          </section>
        </>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <WeatherPanel />
        <section className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Connection health</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Full detail, including what still needs a manual step, lives in Integrations &amp; operations.
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-center justify-between gap-2">
              <span>Monday.com</span>
              <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs text-red-700">
                blocked · no token
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span>Open-Meteo</span>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                live · see panel
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span>Work agent</span>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
                read-only · see evaluation
              </span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}