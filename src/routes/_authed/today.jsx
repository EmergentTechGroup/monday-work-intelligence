import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createFileRoute, Link } from "@tanstack/react-router";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/PageHeader";
import ErrorState from "@/components/states/ErrorState";
import SkeletonCards from "@/components/states/SkeletonCards";
import AttentionList from "@/components/today/AttentionList";
import MorningBriefPlayer from "@/components/today/MorningBriefPlayer";
import OnTrackStrip from "@/components/today/OnTrackStrip";
import RiskRadar from "@/components/today/RiskRadar";
import AttentionSummary from "@/components/today/AttentionSummary";
import ThisWeekStrip from "@/components/today/ThisWeekStrip";
import WeeklyBriefing from "@/components/today/WeeklyBriefing";
import ItemPanel from "@/components/items/ItemPanel";
import LastSynced from "@/components/sync/LastSynced";
import SyncAlert from "@/components/sync/SyncAlert";
import RefreshDataButton from "@/components/sync/RefreshDataButton";
import VoiceAssistantButton from "@/components/voice/VoiceAssistantButton";
import { getOutsideContext } from "@/lib/server-fns";
import { useAuth } from "@/lib/AuthContext";
import { openItems, rankAttention } from "@/lib/attention";
import { onTrackSummary } from "@/lib/onTrack";
import { fmtDate, todayUtc } from "@/lib/format";

export const Route = createFileRoute("/_authed/today")({
  head: () => ({
    meta: [
      { title: "Today · Monday Work Intelligence" },
      { name: "description", content: "The work items that need attention today across your monday.com boards." },
    ],
  }),
  component: TodayPage,
});

function TodayPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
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

  const { data: recentRuns } = useQuery({
    queryKey: ["sync-runs", "recent"],
    queryFn: async () => {
      const page = await base44.entities.SyncRun.list({ limit: 5, sort: "-started_at" });
      return page?.items ?? [];
    },
  });
  const lastSync = recentRuns?.[0] ?? null;

  const fetchOutside = useServerFn(getOutsideContext);
  const { data: outside } = useQuery({
    queryKey: ["outside-context"],
    queryFn: () => fetchOutside(),
    staleTime: 10 * 60 * 1000,
    retry: false,
  });

  const rows = rankAttention(itemsQuery.data ?? [], today);
  const open = openItems(itemsQuery.data ?? []);
  const onTrack = onTrackSummary(itemsQuery.data ?? [], today);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today"
        subtitle={fmtDate(today)}
        actions={
          <>
            <VoiceAssistantButton />
            <LastSynced run={lastSync} />
            {isAdmin ? <RefreshDataButton /> : null}
          </>
        }
      />

      <SyncAlert runs={recentRuns ?? []} />

      {isAdmin ? <MorningBriefPlayer /> : null}

      {itemsQuery.isLoading ? (
        <div className="h-[74px] animate-pulse rounded-lg border border-border bg-card" aria-hidden="true" />
      ) : (
        <OnTrackStrip summary={onTrack} onOpen={setOpenItem} />
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="rounded-lg border border-border bg-card p-4">
          {itemsQuery.isLoading ? (
            <div className="space-y-2" aria-hidden="true">
              <div className="h-7 w-72 max-w-full animate-pulse rounded bg-muted" />
              <div className="h-5 w-56 max-w-full animate-pulse rounded bg-muted" />
            </div>
          ) : (
            <>
              <p className="text-lg font-semibold tracking-tight">
                {rows.length} of {open.length} items need attention this week
              </p>
              <div className="mt-2">
                <AttentionSummary rows={rows} />
              </div>
            </>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <span>Scheduled sync runs every 15 minutes</span>
            <span aria-hidden="true">·</span>
            <Link to="/operations" className="font-medium text-primary underline-offset-4 hover:underline">
              Integrations &amp; operations
            </Link>
          </p>
        </div>

        <WeeklyBriefing items={itemsQuery.data ?? []} />
      </div>

      {itemsQuery.isError ? (
        <ErrorState
          title="Could not read your work items"
          message={itemsQuery.error?.message || "The request failed."}
          onRetry={() => itemsQuery.refetch()}
        />
      ) : itemsQuery.isLoading ? (
        <SkeletonCards count={6} />
      ) : (
        <AttentionList rows={rows} onOpen={setOpenItem} />
      )}

      <RiskRadar />

      <ThisWeekStrip
        forecast={outside?.forecast ?? []}
        holidays={outside?.holidays ?? []}
        items={itemsQuery.data ?? []}
        source={outside?.forecast_source}
        fetchedAt={outside?.forecast_fetched_at}
      />

      <p className="text-sm text-muted-foreground">
        Outside data: Nager.Date holidays and Open-Meteo forecast, with a National Weather Service fallback. No keys
        used.
      </p>

      <ItemPanel item={openItem} onClose={() => setOpenItem(null)} />
    </div>
  );
}