import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Loader2, RefreshCw, Sparkles, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { askWorkAgent } from "@/lib/server-fns";
import { nudgeLinesByOwner } from "@/lib/attention";

const buttonClass =
  "inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-medium hover:bg-secondary disabled:opacity-40";

export default function WeeklyBriefing({ items = [] }) {
  const ask = useServerFn(askWorkAgent);
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(false);
  const [elapsed, setElapsed] = useState(null);

  const nudgeLines = nudgeLinesByOwner(items);
  const failed = result?.status === "error" || result?.status === "no_data";
  const ready = result && !failed;

  const generate = async () => {
    if (pending) return;
    setPending(true);
    setElapsed(null);
    const startedAt = Date.now();
    try {
      const answer = await ask({ data: { question: "weekly briefing" } });
      setResult(answer);
    } catch (err) {
      setResult({
        status: "error",
        answer: `The agent could not be reached (${err?.message || "request failed"}). No answer was generated.`,
      });
    } finally {
      setElapsed((Date.now() - startedAt) / 1000);
      setPending(false);
    }
  };

  const copy = async (text, label) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied.`);
  };

  return (
    <section className="flex flex-col rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Weekly briefing</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Totals, the top at-risk items and one nudge.</p>
        </div>
        {elapsed !== null ? (
          <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">Ready in {elapsed.toFixed(1)} s</span>
        ) : null}
      </div>

      {result ? (
        <div
          className={`mt-3 rounded-md border px-3 py-2 text-sm ${
            failed ? "border-amber-200 bg-amber-50 text-amber-900" : "border-border bg-muted/40"
          }`}
        >
          <p className="flex items-start gap-2 whitespace-pre-line">
            {failed ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> : null}
            <span>{result.answer}</span>
          </p>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          {pending ? "Building the briefing from your visible work items…" : "No briefing generated yet."}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={generate}
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          Generate briefing
        </button>

        {failed ? (
          <button onClick={generate} disabled={pending} className={buttonClass}>
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        ) : null}

        <button onClick={() => copy(ready ? result.answer : "", "Briefing")} disabled={!ready} className={buttonClass}>
          <Copy className="h-3.5 w-3.5" /> Copy briefing
        </button>

        <button
          onClick={() => copy(nudgeLines.join("\n"), "Nudges")}
          disabled={!nudgeLines.length}
          className={buttonClass}
        >
          <Copy className="h-3.5 w-3.5" /> Copy all nudges
        </button>
      </div>

      <p className="mt-3 text-[11px] text-muted-foreground">
        Drafts only. Nothing is sent to monday.com or anyone else.
      </p>
    </section>
  );
}