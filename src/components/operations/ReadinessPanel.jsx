import StateChip from "@/components/operations/StateChip";
import ReadinessRow from "./ReadinessRow";
import ReadinessBadge from "./ReadinessBadge";
import { fmtDateTime, fmtRelative } from "@/lib/format";
import { forecastSourceLabel } from "@/lib/outside";

/** Names only. The readiness panel never receives or renders a secret value. */
const WHATSAPP_SECRETS = [
  ["verify_token", "WHATSAPP_VERIFY_TOKEN"],
  ["app_secret", "WHATSAPP_APP_SECRET"],
  ["access_token", "WHATSAPP_ACCESS_TOKEN"],
  ["phone_number_id", "WHATSAPP_PHONE_NUMBER_ID"],
];

const GITHUB_NOTE =
  "Pull requests get an access and merge report. Branch protection and rulesets are reported, not enforced, on this GitHub plan.";

export default function ReadinessPanel({ health = [], latestRun, state, user, deploys = [], outside }) {
  const monday = health.find((record) => record.service.startsWith("Monday.com"));
  const tokenMissing = Boolean(state) && !state.monday_token_configured;
  const mondayState = tokenMissing ? "blocked" : monday?.state || "not_implemented";

  const flags = state?.whatsapp;
  const missing = WHATSAPP_SECRETS.filter(([key]) => !flags?.[key]).map(([, name]) => name);
  const whatsappConnected = Boolean(flags) && missing.length === 0;

  const latestDeploy = deploys[0];
  const outsideOk = outside?.ok === true;
  const forecastSource = forecastSourceLabel(outside?.forecast_source);
  const forecastFetchedAt = fmtDateTime(outside?.forecast_fetched_at || outside?.fetched_at);
  // A provider that failed is named even when the other one supplied the forecast.
  const forecastFailures = Object.entries(outside?.source_failures || {})
    .map(([source, category]) => `${forecastSourceLabel(source) || source} returned ${category}`)
    .join("; ");

  const mondayCounts = latestRun
    ? ` · ${latestRun.inserted ?? 0} inserted, ${latestRun.updated ?? 0} updated`
    : "";

  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">Readiness</h2>
        <span className="text-sm text-muted-foreground">Secret names only, never values</span>
      </div>

      <div className="divide-y divide-border">
        <ReadinessRow
          name="monday.com"
          sub="Board sync"
          badge={<StateChip state={mondayState} />}
          fact={
            latestRun
              ? `Last sync ${latestRun.outcome} · ${fmtRelative(latestRun.started_at)}${mondayCounts}`
              : "No sync has run yet."
          }
          next={
            tokenMissing
              ? "Next: add MONDAY_API_TOKEN in Secrets, then run a sync."
              : `Next: ${monday?.next_step || "Run a sync to confirm the token still reads the boards."}`
          }
        />

        <ReadinessRow
          name="Sign-in"
          sub="Auth0 SSO (OIDC)"
          badge={<ReadinessBadge tone="good">Connected</ReadinessBadge>}
          fact={`Signed in as ${user?.email || "—"} · role ${user?.role || "—"}`}
          next="Next: roles live on the user record; an admin can change them from App Users."
        />

        <ReadinessRow
          name="AI agent"
          sub="In-app chat and WhatsApp"
          badge={<ReadinessBadge tone="neutral">Read-only</ReadinessBadge>}
          fact="Read-only, answers from synced items."
          next="Next: ask it from the Agent page, or from an inbound WhatsApp message."
        />

        <ReadinessRow
          name="WhatsApp"
          sub="Base44 agent channel"
          badge={<ReadinessBadge tone="good">Base44-managed number</ReadinessBadge>}
          fact="Native agent channel: Base44 manages the number, so there is no Meta app, webhook URL or secret. The person sends the first message with the activation code from Chat on WhatsApp, which links the chat to their signed-in account."
          next="Next: open Ask the agent and choose Chat on WhatsApp to get the activation code."
          note={
            !flags
              ? "Optional alternative: the older Meta Cloud API webhook also runs when its four secrets are set."
              : whatsappConnected
                ? "Optional alternative: the older Meta Cloud API webhook is configured and answers signed calls."
                : `Optional alternative: the older Meta Cloud API webhook runs only once ${missing.join(", ")} ${
                    missing.length === 1 ? "is" : "are"
                  } set.`
          }
        />

        <ReadinessRow
          name="GitHub"
          sub="Deploy notifications"
          badge={
            <ReadinessBadge tone={latestDeploy ? "good" : "neutral"}>
              {latestDeploy ? "Receiving events" : "No events yet"}
            </ReadinessBadge>
          }
          fact={
            latestDeploy
              ? `Latest ${String(latestDeploy.sha || "").slice(0, 7)} · ${latestDeploy.actor || "unknown"} · ${fmtDateTime(latestDeploy.received_at)}`
              : "No deploy event has arrived yet."
          }
          next={GITHUB_NOTE}
        />

        <ReadinessRow
          name="Outside data"
          sub={`Nager.Date and ${forecastSource || "the forecast"}`}
          badge={
            <ReadinessBadge tone={!outside ? "neutral" : outsideOk ? "good" : "warn"}>
              {!outside ? "Checking" : outsideOk ? "Loaded" : "Degraded"}
            </ReadinessBadge>
          }
          fact={
            !outside
              ? "Reading the calendar and forecast…"
              : outsideOk
                ? `${outside.holidays?.length ?? 0} holidays and a 7-day forecast from ${
                    forecastSource || "the forecast"
                  } · fetched ${forecastFetchedAt}`
                : `Last call returned ${outside.error_category} · fetched ${fmtDateTime(outside.fetched_at)}${
                    outside.holidays?.length ? ` · ${outside.holidays.length} holidays still available` : ""
                  }`
          }
          next={
            outsideOk
              ? "Next: nothing to do; Today and the item panel read this payload."
              : "Next: it retries on the next page load, and the rest of the app keeps working."
          }
          note={forecastFailures || undefined}
        />
      </div>
    </section>
  );
}