import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/PageHeader";
import AttentionList from "@/components/today/AttentionList";
import ThisWeekStrip from "@/components/today/ThisWeekStrip";
import WeeklyBriefing from "@/components/today/WeeklyBriefing";
import ItemPanel from "@/components/items/ItemPanel";
import { getOutsideContext } from "@/lib/server-fns";
import { openItems, rankAttention } from "@/lib/attention";
import { fmtRelative, todayUtc } from "@/lib/format";

export const Route = createFileRoute("/_authed/today")({
  head: () => ({
    meta: [
      { title: "Today · Monday Work Intelligence" },
      { name: "description", content: "The work items that need attention today across your monday.com boards." },
    ],
  }),
  component: TodayPage,
});

const longDate = (iso) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

function Skeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-36 animate-pulse rounded-lg border border-border bg-card" />
      ))}
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-4">
      <p className="flex items-center gap-1.5 text-sm font-medium text-red-800">
        <AlertTriangle className="h-4 w-4" /> Could not read your work items
      </p>
      <p className="mt-1 text-xs text-red-800">{message}</p>
      <button
        onClick={onRetry}
        className="mt-3 rounded-md border border-red-300 bg-card px-2.5 py-1 text-xs font-medium text-red-800 hover:bg-red-100"
      >
        Retry
      </button>
    </div>
  );
}

function TodayPage() {
  const today = todayUtc();
  const [openItem, setOpenItem] = useState(null);

  const itemsQuery = useQuery({
    queryKey: ["work-items", "today"],
    queryFn: async () => {
      const page = await base44.entities.WorkItem.list({ limit: 500, sort: "due_date" });
      return page?.items ?? [];
    },
    retry: false,
  });

  const { data: lastSync } = useQuery({
    queryKey: ["sync-runs", "latest"],
    queryFn: async () => {
      const page = await base44.entities.SyncRun.list({ limit: 1, sort: "-started_at" });
      return page?.items?.[0] ?? null;
    },
  });

  const fetchOutside = useServerFn(getOutsideContext);
  const { data: outside } = useQuery({
    queryKey: ["outside-context"],
    queryFn: () => fetchOutside(),
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

  const rows = rankAttention(itemsQuery.data ?? [], today);
  const open = openItems(itemsQuery.data ?? []);

  return (
    <div className="space-y-6">
      <PageHeader title="Today" subtitle={longDate(today)} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-lg font-semibold tracking-tight">
            {rows.length} of {open.length} items need attention this week
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>
              {lastSync
                ? `Last synced ${fmtRelative(lastSync.finished_at || lastSync.started_at)}`
                : "No sync has run yet"}
            </span>
            <span aria-hidden="true">·</span>
            <Link to="/operations" className="font-medium text-primary underline-offset-4 hover:underline">
              Integrations &amp; operations
            </Link>
          </p>
        </div>

        <WeeklyBriefing items={itemsQuery.data ?? []} />
      </div>

      {itemsQuery.isLoading ? (
        <Skeleton />
      ) : itemsQuery.isError ? (
        <ErrorState
          message={itemsQuery.error?.message || "The request failed."}
          onRetry={() => itemsQuery.refetch()}
        />
      ) : (
        <AttentionList rows={rows} onOpen={setOpenItem} />
      )}

      <ThisWeekStrip
        forecast={outside?.forecast ?? []}
        holidays={outside?.holidays ?? []}
        items={itemsQuery.data ?? []}
      />

      <p className="text-xs text-muted-foreground">
        Outside data: Nager.Date holidays and Open-Meteo forecast, with a National Weather Service fallback. No keys
        used.
      </p>

      <ItemPanel item={openItem} onClose={() => setOpenItem(null)} />
    </div>
  );
}