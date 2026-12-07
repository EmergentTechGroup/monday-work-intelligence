import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, PlayCircle, PlugZap } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { getIntegrationState, getOutsideContext, runMondaySync } from "@/lib/server-fns";
import { useAuth } from "@/lib/AuthContext";
import PageHeader from "@/components/PageHeader";
import ReadinessPanel from "@/components/operations/ReadinessPanel";
import ServiceCard from "@/components/operations/ServiceCard";
import SyncHistory from "@/components/operations/SyncHistory";
import DeploymentEvents from "@/components/operations/DeploymentEvents";
import WhatsAppCard from "@/components/operations/WhatsAppCard";
import MondayBriefingCard from "@/components/operations/MondayBriefingCard";
import WeatherPanel from "@/components/WeatherPanel";
import LastSynced from "@/components/sync/LastSynced";
import EmptyState from "@/components/states/EmptyState";
import ErrorState from "@/components/states/ErrorState";
import SkeletonList from "@/components/states/SkeletonList";

export const Route = createFileRoute("/_authed/operations")({
  head: () => ({
    meta: [
      { title: "Integrations & operations · Monday Work Intelligence" },
      { name: "description", content: "Truthful connection state, sync history and next diagnostic step for each service." },
    ],
  }),
  component: OperationsPage,
});

function OperationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === "admin";

  const checkState = useServerFn(getIntegrationState);
  const sync = useServerFn(runMondaySync);
  const fetchOutside = useServerFn(getOutsideContext);

  const stateQuery = useQuery({ queryKey: ["integration-state"], queryFn: () => checkState() });

  // Never throws: the payload carries ok/error_category, which is what the readiness row reports.
  const outsideQuery = useQuery({
    queryKey: ["outside-context", "operations"],
    queryFn: () => fetchOutside(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const healthQuery = useQuery({
    queryKey: ["integration-health"],
    queryFn: async () => {
      const page = await base44.entities.IntegrationHealth.list({ limit: 50, sort: "sort_order" });
      return page?.items ?? [];
    },
  });

  const runsQuery = useQuery({
    queryKey: ["sync-runs"],
    queryFn: async () => {
      const page = await base44.entities.SyncRun.list({ limit: 10, sort: "-started_at" });
      return page?.items ?? [];
    },
  });

  const deploysQuery = useQuery({
    queryKey: ["deployment-events"],
    queryFn: async () => {
      const page = await base44.entities.DeploymentEvent.list({ limit: 5, sort: "-received_at" });
      return page?.items ?? [];
    },
  });

  // The message store is admin-only in its access rules, so only an admin reads it.
  const messagesQuery = useQuery({
    queryKey: ["whatsapp-messages"],
    enabled: isAdmin,
    queryFn: async () => {
      const page = await base44.entities.WhatsAppMessage.list({ limit: 5, sort: "-received_at" });
      return page?.items ?? [];
    },
  });

  const state = stateQuery.data;
  const outside = outsideQuery.data;
  const health = healthQuery.data ?? [];
  const runs = runsQuery.data ?? [];
  const deploys = deploysQuery.data ?? [];
  const whatsappMessages = messagesQuery.data ?? [];

  // Only a missing credential overrides the stored state; otherwise the card shows what the last run recorded.
  const mondayOverride =
    state && !state.monday_token_configured
      ? {
          state: "blocked",
          detail: "No Monday API token is present on the server. The sync path exists but cannot read the live API.",
        }
      : undefined;

  const coreQueries = [stateQuery, healthQuery, runsQuery, deploysQuery, messagesQuery];
  const coreError = coreQueries.find((query) => query.isError);
  const retryCore = () => coreQueries.forEach((query) => query.isError && query.refetch());

  const onSync = async () => {
    const result = await sync();
    if (result.outcome === "success")
      toast.success(
        `Sync completed: ${result.inserted} inserted, ${result.updated} updated, ${result.skipped ?? 0} skipped.`,
      );
    else toast.warning(`Sync ${result.outcome}: ${result.message}`);
    queryClient.invalidateQueries({ queryKey: ["sync-runs"] });
    queryClient.invalidateQueries({ queryKey: ["work-items"] });
    queryClient.invalidateQueries({ queryKey: ["boards"] });
    queryClient.invalidateQueries({ queryKey: ["integration-state"] });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations & operations"
        subtitle="Each service reports its real state; no credential values or raw payloads are shown on this page."
      />

      {coreError ? (
        <ErrorState
          title="Could not read the integration state"
          message={coreError.error?.message || "The data request failed."}
          onRetry={retryCore}
        />
      ) : (
        <ReadinessPanel
          health={health}
          latestRun={runs[0]}
          state={state}
          user={user}
          deploys={deploys}
          outside={outside}
        />
      )}

      <section className="rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Monday.com sync</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Read-only, paginated, upserted on the external item id. Repeats update instead of duplicating, and an empty
              or partial response never deletes local records.
            </p>
            <p className="mt-1">
              <LastSynced run={runs[0]} />
            </p>
          </div>
          <button
            onClick={onSync}
            disabled={!isAdmin}
            title={isAdmin ? "Run a read-only sync" : "Admin role required"}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40"
          >
            <PlayCircle className="h-4 w-4" /> Run sync now
          </button>
        </div>
        {!isAdmin ? (
          <p className="mt-2 rounded-md bg-secondary px-3 py-2 text-sm text-muted-foreground">
            Your role is not admin, so the sync control is disabled here and the server also refuses the call.
          </p>
        ) : null}
      </section>

      <MondayBriefingCard isAdmin={isAdmin} />

      <section>
        <h2 className="mb-2 text-sm font-semibold">Service state</h2>
        {healthQuery.isLoading ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="h-48 animate-pulse rounded-lg border border-border bg-card" />
            ))}
          </div>
        ) : health.length === 0 ? (
          <div className="rounded-lg border border-border bg-card">
            <EmptyState
              icon={PlugZap}
              title="No service records yet"
              message="The service catalogue is seeded with the app; reload the page to read it again."
              action={
                <button
                  type="button"
                  onClick={() => healthQuery.refetch()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-secondary"
                >
                  Reload the catalogue
                </button>
              }
            />
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {health.map((record) => (
              <ServiceCard
                key={record.id}
                record={record}
                override={record.service.startsWith("Monday.com") ? mondayOverride : undefined}
              />
            ))}
          </div>
        )}
      </section>

      <WhatsAppCard
        state={state}
        isAdmin={isAdmin}
        messages={whatsappMessages}
        onRefresh={() => queryClient.invalidateQueries({ queryKey: ["whatsapp-messages"] })}
      />

      <section className="rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold">Sync history</h2>
          <span className="text-sm text-muted-foreground">Last 10 attempts</span>
        </div>
        {runsQuery.isLoading ? <SkeletonList rows={4} /> : <SyncHistory runs={runs} />}
      </section>

      <section className="rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold">Recent deployments</h2>
          <span className="text-sm text-muted-foreground">Posted by the GitHub workflow</span>
        </div>
        {deploysQuery.isLoading ? <SkeletonList rows={3} /> : <DeploymentEvents events={deploys} />}
      </section>

      <WeatherPanel />

      {runs.some((run) => run.outcome === "blocked") ? (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 shrink-0" /> A blocked run means the prerequisite (usually the API token) is
          missing — it is recorded rather than hidden.
        </p>
      ) : null}
    </div>
  );
}