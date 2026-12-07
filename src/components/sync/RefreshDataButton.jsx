import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { runMondaySync } from "@/lib/server-fns";

const INVALIDATE = ["sync-runs", "work-items", "boards", "risk-snapshots", "integration-state", "integration-health"];

/**
 * Admin-only immediate refresh: the same read-only sync the scheduled workflow runs.
 * Disabled while a run is in flight, and the outcome stays visible next to the button.
 */
export default function RefreshDataButton() {
  const queryClient = useQueryClient();
  const sync = useServerFn(runMondaySync);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);

  const run = async () => {
    setRunning(true);
    setResult(null);
    try {
      const outcome = await sync();
      setResult(outcome);
      if (outcome.outcome === "success") {
        toast.success(
          `Refresh complete: ${outcome.inserted} inserted, ${outcome.updated} updated, ${outcome.skipped ?? 0} skipped.`,
        );
      } else {
        toast.warning(`Refresh ${outcome.outcome}: ${outcome.message}`);
      }
      INVALIDATE.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
    } catch (error) {
      toast.error(error?.message || "The refresh failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={run}
        disabled={running}
        className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-secondary disabled:opacity-50"
      >
        {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        {running ? "Refreshing…" : "Refresh data"}
      </button>
      {result ? (
        <span className="text-sm text-muted-foreground">
          {result.outcome === "success"
            ? `${result.inserted} inserted, ${result.updated} updated, ${result.skipped ?? 0} skipped`
            : `${result.outcome}: ${result.message}`}
        </span>
      ) : null}
    </>
  );
}