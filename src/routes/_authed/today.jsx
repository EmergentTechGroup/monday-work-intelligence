import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CalendarClock, CircleSlash, ListChecks } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import SourceBadge from "@/components/SourceBadge";
import { useSourceMode } from "@/lib/useSourceMode";
import { STATUS_CHIP, fmtDate, fmtDateTime, isOverdue, todayUtc } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/today")({
  head: () => ({
    meta: [
      { title: "Today · Monday Work Intelligence" },
      { name: "description", content: "What needs attention today across your monday.com boards." },
    ],
  }),
  component: TodayPage,
});

function TodayPage() {
  const { mode, mixed } = useSourceMode();
  const today = todayUtc();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["work-items", "today"],
    queryFn: async () => {
      const page = await base44.entities.WorkItem.list({ limit: 500, sort: "due_date" });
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

  const overdue = items.filter((item) => isOverdue(item, today));
  const dueToday = items.filter((item) => item.due_date === today && item.status !== "Done");
  const atRisk = items.filter((item) => item.status === "Blocked" || item.status === "Stuck");
  const inProgress = items.filter((item) => item.status === "In progress");

  const overdueIds = new Set(overdue.map((item) => item.id));
  const attention = [...overdue, ...atRisk.filter((item) => !overdueIds.has(item.id))].sort((a, b) =>
    String(a.due_date || "9999-12-31").localeCompare(String(b.due_date || "9999-12-31")),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today"
        subtitle="Your daily brief: what is overdue, blocked or due today, drawn from the work items your account can read."
        actions={
          <>
            <SourceBadge mode={mode} detail={mixed ? "mixed sources" : undefined} />
            <p className="text-xs text-muted-foreground">
              {lastSync
                ? `Last sync: ${lastSync.outcome} · ${fmtDateTime(lastSync.finished_at || lastSync.started_at)}`
                : "No sync has run yet"}
            </p>
          </>
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border border-border bg-card" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            label="Overdue"
            value={overdue.length}
            hint="Past due, not done"
            icon={AlertTriangle}
            tone={overdue.length ? "danger" : "good"}
          />
          <StatCard label="Due today" value={dueToday.length} hint="Deadline is today" icon={CalendarClock} />
          <StatCard label="Blocked or stuck" value={atRisk.length} hint="Waiting on something" icon={CircleSlash} tone={atRisk.length ? "warn" : "default"} />
          <StatCard label="In progress" value={inProgress.length} hint="Currently being worked" icon={ListChecks} />
        </div>
      )}

      <section className="rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold">Needs attention</h2>
          <span className="text-xs text-muted-foreground">Overdue, blocked or stuck</span>
        </div>
        {isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-8 animate-pulse rounded bg-muted" />
            ))}
          </div>
        ) : attention.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">Nothing is overdue, blocked or stuck right now.</p>
        ) : (
          <ul className="divide-y divide-border">
            {attention.map((item) => (
              <li key={item.id} className="px-4 py-3">
                <Link to="/items/$itemId" params={{ itemId: item.id }} className="group flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-sm font-medium group-hover:underline">{item.title}</span>
                  <span className="text-xs text-muted-foreground">{item.board_name}</span>
                  <span className={cn("rounded-full border px-2 py-0.5 text-xs", STATUS_CHIP[item.status] || "")}>
                    {item.status}
                  </span>
                  <span className="ml-auto text-xs text-muted-foreground">{item.owner || "Unassigned"}</span>
                  <span
                    className={cn(
                      "w-full text-xs sm:w-auto",
                      isOverdue(item, today) ? "font-medium text-red-600" : "text-muted-foreground",
                    )}
                  >
                    due {fmtDate(item.due_date)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}