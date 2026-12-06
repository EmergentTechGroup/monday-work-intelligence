import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Radar, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import EmptyState from "@/components/states/EmptyState";
import ErrorState from "@/components/states/ErrorState";
import RiskCard from "@/components/today/RiskCard";
import { refreshRiskSnapshots } from "@/lib/server-fns";
import { fmtDate } from "@/lib/format";

const TREND_DAYS = 14;
const NO_ROWS = [];

/** One entry per board: its newest snapshot plus one score per day for the sparkline. */
function buildCards(rows) {
  const byBoard = new Map();
  for (const row of rows) {
    if (!row?.board_name) continue;
    const list = byBoard.get(row.board_name) ?? [];
    list.push(row);
    byBoard.set(row.board_name, list);
  }

  return [...byBoard.entries()]
    .map(([board, list]) => {
      const ordered = [...list].sort(
        (a, b) =>
          String(a.snapshot_date).localeCompare(String(b.snapshot_date)) ||
          String(a.created_date).localeCompare(String(b.created_date)),
      );
      const perDay = new Map();
      for (const row of ordered) perDay.set(row.snapshot_date, Number(row.risk_score) || 0);
      const trend = [...perDay.entries()].slice(-TREND_DAYS).map(([, score]) => score);
      const latest = ordered[ordered.length - 1];

      return {
        board,
        snapshotDate: latest.snapshot_date,
        score: Math.max(0, Math.min(100, Math.round(Number(latest.risk_score) || 0))),
        risks: (latest.top_risks ?? []).slice(0, 3),
        action: latest.recommended_action || "",
        summary: latest.summary || "",
        trend,
      };
    })
    .sort((a, b) => b.score - a.score);
}

export default function RiskRadar() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const queryClient = useQueryClient();
  const refresh = useServerFn(refreshRiskSnapshots);
  const [running, setRunning] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["risk-snapshots"],
    queryFn: async () => {
      const page = await base44.entities.RiskSnapshot.list({ limit: 500, sort: "-snapshot_date" });
      return page?.items ?? [];
    },
    retry: false,
  });

  const rows = data ?? NO_ROWS;
  const cards = useMemo(() => buildCards(rows), [rows]);
  const lastBuilt = rows[0]?.snapshot_date ?? null;

  const run = async () => {
    setRunning(true);
    try {
      const result = await refresh();
      if (result?.ok === false) {
        toast.error(result?.message || result?.error || "The risk refresh failed.");
      } else {
        toast.success(`Risk radar rebuilt for ${result?.created ?? 0} board${result?.created === 1 ? "" : "s"}.`);
      }
      await queryClient.invalidateQueries({ queryKey: ["risk-snapshots"] });
    } catch (err) {
      toast.error(err?.message || "The risk refresh failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Portfolio risk radar</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            One score per board, rebuilt daily at 7:00 AM
            {lastBuilt ? ` · last snapshot ${fmtDate(lastBuilt)}` : ""}
          </p>
        </div>
        {isAdmin ? (
          <button
            type="button"
            onClick={run}
            disabled={running}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-secondary disabled:opacity-50"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {running ? "Scoring…" : "Refresh now"}
          </button>
        ) : null}
      </div>

      {isError ? (
        <ErrorState
          title="Could not read the risk snapshots"
          message={error?.message || "The request failed."}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-56 animate-pulse rounded-lg border border-border bg-card" aria-hidden="true" />
          ))}
        </div>
      ) : cards.length === 0 ? (
        <div className="rounded-lg border border-border bg-card">
          <EmptyState
            icon={Radar}
            title="No risk snapshots yet"
            message={
              isAdmin
                ? "Press Refresh now to score every board straight away. The scheduled run builds one snapshot per board every morning at 7:00 AM."
                : "The first snapshot is built every morning at 7:00 AM."
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <RiskCard
              key={card.board}
              board={card.board}
              score={card.score}
              risks={card.risks}
              action={card.action}
              summary={card.summary}
              trend={card.trend}
            />
          ))}
        </div>
      )}
    </section>
  );
}