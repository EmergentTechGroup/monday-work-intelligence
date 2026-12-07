import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronRight, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { sendBriefingNow } from "@/lib/server-fns";
import { fmtDateTime, fmtRelative } from "@/lib/format";

export default function MondayBriefingCard({ isAdmin }) {
  const queryClient = useQueryClient();
  const send = useServerFn(sendBriefingNow);
  const [pending, setPending] = useState(false);
  const [showEmail, setShowEmail] = useState(false);

  // The run log holds recipient addresses and the sent email, so its access rules are admin-only.
  const { data: last, isLoading } = useQuery({
    queryKey: ["briefing-runs", "latest"],
    enabled: Boolean(isAdmin),
    queryFn: async () => {
      const page = await base44.entities.BriefingRun.list({ limit: 1, sort: "-sent_at" });
      return page?.items?.[0] ?? null;
    },
  });

  const onSend = async () => {
    setPending(true);
    try {
      const result = await send();
      if (result.ok) toast.success(`Briefing sent to ${result.sent} ${result.sent === 1 ? "admin" : "admins"}.`);
      else toast.warning(`Briefing not sent: ${result.detail}`);
      queryClient.invalidateQueries({ queryKey: ["briefing-runs"] });
    } catch (error) {
      toast.error(error?.message || "The briefing could not be sent.");
    } finally {
      setPending(false);
    }
  };

  const results = Array.isArray(last?.results) ? last.results : [];

  if (!isAdmin) {
    return (
      <section className="rounded-lg border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">Monday briefing</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Every Monday at 8:00 America/New_York the headline and the top five items go by email to admins. The run log,
          the per-recipient results and the sent email are admin-only.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">Monday briefing</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Every Monday at 8:00 America/New_York the headline and the top five items go by email to admins. The
            numbers come from the same rule the Today page uses.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isLoading
              ? "Reading the last run…"
              : last
                ? `Last run ${fmtRelative(last.sent_at)} · ${last.outcome} · ${last.headline} · ${last.recipients} ${
                    last.recipients === 1 ? "recipient" : "recipients"
                  } · ${fmtDateTime(last.sent_at)}`
                : "No run recorded yet."}
          </p>
        </div>
        <button
          onClick={onSend}
          disabled={!isAdmin || pending}
          title={isAdmin ? "Send the briefing now" : "Admin role required"}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Send now
        </button>
      </div>

      {results.length ? (
        <div className="mt-3 rounded-md border border-border bg-secondary/50 px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Last run, per recipient
          </p>
          <ul className="mt-1">
            {results.map((row, index) => (
              <li
                key={`${row.email}-${index}`}
                className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-border py-1.5 text-sm last:border-b-0"
              >
                <span className="break-all font-medium text-foreground">{row.email}</span>
                <span
                  className={`rounded-full border px-1.5 py-0.5 text-xs font-medium ${
                    row.status === "sent"
                      ? "border-green-200 bg-green-50 text-green-800"
                      : row.status === "failed"
                        ? "border-red-200 bg-red-50 text-red-800"
                        : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  {row.status}
                </span>
                {row.error ? <span className="text-xs text-muted-foreground">{row.error}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {last?.subject || last?.body ? (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowEmail((open) => !open)}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            aria-expanded={showEmail}
          >
            {showEmail ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            {showEmail ? "Hide email" : "View email"}
          </button>
          {showEmail ? (
            <div className="mt-2 rounded-md border border-border bg-secondary/50 p-3">
              <p className="text-sm font-medium">{last.subject || "No subject recorded"}</p>
              <pre className="mt-2 whitespace-pre-wrap break-words font-body text-sm leading-relaxed text-muted-foreground">
                {last.body || "The body was not recorded for this run."}
              </pre>
            </div>
          ) : null}
        </div>
      ) : null}

      {!isAdmin ? (
        <p className="mt-2 rounded-md bg-secondary px-3 py-2 text-sm text-muted-foreground">
          Your role is not admin, so the send control is disabled here and the server also refuses the call.
        </p>
      ) : null}
    </section>
  );
}