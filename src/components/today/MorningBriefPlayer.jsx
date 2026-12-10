import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Headphones, Loader2, MessageCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import EmptyState from "@/components/states/EmptyState";
import ErrorState from "@/components/states/ErrorState";
import { regenerateMorningBrief } from "@/lib/server-fns";
import { fmtDate } from "@/lib/format";

/**
 * The morning brief player. It reads the saved row and plays its stored audio_url: opening the
 * page never regenerates the audio. Only an admin can ask for a fresh one.
 */
export default function MorningBriefPlayer() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const queryClient = useQueryClient();
  const regenerate = useServerFn(regenerateMorningBrief);
  const [running, setRunning] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["morning-brief"],
    queryFn: async () => {
      const page = await base44.entities.MorningBrief.list({ limit: 1, sort: "-date" });
      return page?.items?.[0] ?? null;
    },
    retry: false,
  });

  const run = async () => {
    setRunning(true);
    try {
      const result = await regenerate();
      if (result?.ok === false) {
        toast.error(result?.error || "The brief could not be rebuilt.");
      } else {
        toast.success("Morning brief rebuilt.");
      }
      await queryClient.invalidateQueries({ queryKey: ["morning-brief"] });
    } catch (err) {
      toast.error(err?.message || "The brief could not be rebuilt.");
    } finally {
      setRunning(false);
    }
  };

  const regenerateButton = isAdmin ? (
    <button
      type="button"
      onClick={run}
      disabled={running}
      className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-secondary disabled:opacity-50"
    >
      {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
      {running ? "Regenerating…" : "Regenerate"}
    </button>
  ) : null;

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
            <Headphones className="h-4 w-4 text-primary" aria-hidden="true" />
            Listen to the morning brief
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {data?.date ? `${fmtDate(data.date)} · written daily at 7:05 AM` : "Written daily at 7:05 AM"}
          </p>
        </div>
        {regenerateButton}
      </div>

      {isError ? (
        <ErrorState
          className="mt-3"
          title="Could not read the morning brief"
          message={error?.message || "The request failed."}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="mt-3 space-y-2" aria-hidden="true">
          <div className="h-10 w-full animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
        </div>
      ) : !data ? (
        <EmptyState
          icon={Headphones}
          title="No brief yet"
          message={
            isAdmin
              ? "Press Regenerate to write and voice today's brief now. The scheduled run does it every morning at 7:05 AM."
              : "Today's brief is written every morning at 7:05 AM."
          }
        />
      ) : (
        <div className="mt-3 space-y-3">
          <audio controls preload="none" src={data.audio_url} className="w-full">
            Your browser cannot play this audio.
          </audio>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <MessageCircle className="h-4 w-4 text-primary" aria-hidden="true" />
            <Link to="/agent" hash="briefing-on-whatsapp" className="font-medium text-primary hover:underline">
              Get this on WhatsApp
            </Link>
            <span>from the Ask the agent page.</span>
          </p>
          <div className="rounded-md bg-secondary px-3 py-2.5">
            <p className="text-sm font-medium text-foreground">Transcript</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{data.text}</p>
          </div>
        </div>
      )}
    </section>
  );
}