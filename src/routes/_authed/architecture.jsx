import { createContext, useContext, useEffect, useRef } from "react";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, CircleSlash, Search, SearchX, X } from "lucide-react";
import useRunbookSearch from "@/hooks/useRunbook";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import PageHeader from "@/components/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import HighlightText from "@/components/search/Highlight";
import DataTable from "@/components/notebook/DataTable";
import StatusPill from "@/components/notebook/StatusPill";
import {
  accessMatrix,
  agentDesign,
  buildInfo,
  capabilityMatrix,
  ciWorkflowNote,
  dataLifecycle,
  deployWebhook,
  demoScript,
  evaluation,
  failureHandling,
  features,
  limitations,
  manualActions,
  mission,
  risks,
  runbooks,
  scope,
  tests,
  whatsappChannel,
} from "@/content/projectNotebook";
import { apiCalls, apiCallsNote, freshData, secretRows, secretsNote } from "@/content/appGuide";
import AttentionRules from "@/components/runbook/AttentionRules";
import HowToVerify from "@/components/runbook/HowToVerify";
import KnownLimits from "@/components/runbook/KnownLimits";
import OutsideData from "@/components/runbook/OutsideData";
import SystemDiagram from "@/components/runbook/SystemDiagram";
import PagesAndSchedules from "@/components/runbook/PagesAndSchedules";
import ConsoleTour from "@/components/runbook/ConsoleTour";
import WhatTheAppDoes from "@/components/runbook/WhatTheAppDoes";
import ciWorkflow from "@/content/ci-workflow.yml?raw";

export const Route = createFileRoute("/_authed/architecture")({
  head: () => ({
    meta: [
      { title: "Architecture & runbook · Monday Work Intelligence" },
      { name: "description", content: "System design, access matrix, failure handling, test report and setup runbook." },
    ],
  }),
  component: ArchitecturePage,
});

const SECTIONS = [
  ["what", "What the app does"],
  ["purpose", "Purpose"],
  ["pages", "Pages, search & schedules"],
  ["status", "Status summary"],
  ["attention", "Needs attention rule"],
  ["capabilities", "Capability matrix"],
  ["access", "Roles & access"],
  ["diagram", "System diagram"],
  ["flow", "Data flow & trust boundary"],
  ["api", "API calls"],
  ["outside", "Outside data"],
  ["lifecycle", "Data lifecycle"],
  ["failures", "Failure handling"],
  ["agent", "Agent design & evaluation set"],
  ["whatsapp", "WhatsApp channel"],
  ["secrets", "Secrets"],
  ["features", "Feature checklist"],
  ["tests", "Test report"],
  ["runbooks", "Setup runbooks"],
  ["deploy", "Deploy webhook & CI/CD"],
  ["verify", "How to verify"],
  ["walkthrough", "12-minute walkthrough"],
  ["tour", "Pre-sales console tour"],
  ["manual", "Manual actions required"],
  ["limits", "Known limits"],
  ["hardening", "Limitations & hardening"],
];

// Shared by the page's own search: each section registers its text, and hides when it does not match.
const RunbookSearchContext = createContext({ register: () => {}, query: "", matched: null });

function Section({ id, title, children, hint }) {
  const { register, query, matched } = useContext(RunbookSearchContext);
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) register(id, ref.current.textContent || "");
  }, [id, register]);

  if (matched && !matched.has(id)) return null;

  return (
    <section id={id} ref={ref} className="scroll-mt-20">
      <h2 className="text-lg font-semibold tracking-tight">
        <HighlightText text={title} query={query} />
      </h2>
      {hint ? (
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          <HighlightText text={hint} query={query} />
        </p>
      ) : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function ArchitecturePage() {
  // Counts are read from the synced records, never written into the copy.
  const { data: counts } = useQuery({
    queryKey: ["architecture-counts"],
    queryFn: async () => {
      const [boards, items] = await Promise.all([base44.entities.Board.count(), base44.entities.WorkItem.count()]);
      return { boards, items };
    },
  });

  const liveDataset = counts
    ? `Live Monday.com dataset: ${counts.boards} ${counts.boards === 1 ? "board" : "boards"} and ${counts.items} ${counts.items === 1 ? "item" : "items"} read from the synced records, with a provenance badge derived from stored rows`
    : "Live Monday.com dataset: reading the board and item counts from the synced records";

  // Page search: every section registers its own text, then filters and highlights as you type.
  const { query, setQuery, needle, matched, total, register, pageRef } = useRunbookSearch();
  const hash = useLocation({ select: (location) => location.hash });

  // A palette result arrives as a hash: scroll to that section and flash it briefly.
  useEffect(() => {
    if (!hash) return undefined;
    setQuery("");
    const flash = ["bg-accent", "ring-2", "ring-primary/40", "rounded-lg"];
    let target = null;
    let clear;
    // Wait one tick so every section is back on the page if a filter was hiding it.
    const start = setTimeout(() => {
      target = document.getElementById(hash.replace("#", ""));
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      target.classList.add(...flash);
      clear = setTimeout(() => target.classList.remove(...flash), 1800);
    }, 0);
    return () => {
      clearTimeout(start);
      clearTimeout(clear);
      if (target) target.classList.remove(...flash);
    };
  }, [hash]);

  const passed = tests.filter((t) => t.status === "PASS").length;
  const blocked = tests.filter((t) => t.status === "BLOCKED").length;
  const notRun = tests.filter((t) => t.status === "NOT RUN").length;

  const body = (
    <div ref={pageRef} className="space-y-6">
      <PageHeader
        title="Architecture & runbook"
        subtitle="The project notebook: what is built, how access is enforced, what has been tested, and what still needs a human."
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search this page"
          aria-label="Search this page"
          className="h-10 w-full rounded-md border border-input bg-card pl-9 pr-9 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      {needle ? (
        <p className="text-sm text-muted-foreground">
          {matched ? matched.size : 0} of {total} sections match “{query.trim()}”
        </p>
      ) : null}
      {needle && matched && matched.size === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No sections match that search"
          message="Try a shorter word, or clear the box to see the whole runbook again."
        />
      ) : null}

      <Section id="what" title="What the app does">
        <WhatTheAppDoes />
      </Section>

      <Section id="purpose" title="Purpose" hint={mission}>
        <p className="text-sm text-muted-foreground">Built {buildInfo.builtAt}.</p>
      </Section>

      <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav className="hidden lg:block">
          <ul className="sticky top-20 space-y-1 text-sm">
            {(needle && matched ? SECTIONS.filter(([id]) => matched.has(id)) : SECTIONS).map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="block rounded px-2 py-1 text-muted-foreground hover:bg-secondary hover:text-foreground">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-8">
          <Section id="pages" title="Pages, search & schedules" hint="The sidebar, how to search, and what runs on a schedule.">
            <PagesAndSchedules />
          </Section>

          <Section id="status" title="Status summary" hint={scope.goal}>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Tests passing
                </p>
                <p className="mt-1 text-2xl font-semibold text-emerald-900 tabular-nums">{passed}</p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="flex items-center gap-1.5 text-sm font-medium text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" /> Blocked
                </p>
                <p className="mt-1 text-2xl font-semibold text-amber-900 tabular-nums">{blocked}</p>
              </div>
              <div className="rounded-lg border border-border bg-card p-3">
                <p className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                  <CircleSlash className="h-3.5 w-3.5" /> Not run yet
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{notRun}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold">In scope</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {scope.inScope.map((item) => (
                    <li key={item}>{item.startsWith("Live Monday.com dataset") ? liveDataset : item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold">Out of scope</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {scope.outOfScope.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-border bg-card p-3">
              <h3 className="text-sm font-semibold">Assumptions</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {scope.assumptions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </Section>

          <Section
            id="attention"
            title="Needs attention rule"
            hint="Computed in code, then shared by Today, Overview and the agent, so no two surfaces can disagree."
          >
            <AttentionRules />
          </Section>

          <Section id="capabilities" title="Capability matrix" hint="What the platform actually offers, checked in this workspace - not assumed.">
            <DataTable
              columns={[
                { key: "area", label: "Area" },
                { key: "status", label: "Status", render: (r) => <StatusPill status={r.status} /> },
                { key: "evidence", label: "Evidence" },
              ]}
              rows={capabilityMatrix}
            />
          </Section>

          <Section id="access" title="Roles & access" hint="Roles are the platform's built-in admin/user plus entity rules. Hiding a button is never the control.">
            <DataTable
              columns={[
                { key: "capability", label: "Capability" },
                { key: "admin", label: "Admin" },
                { key: "member", label: "Member" },
                { key: "mechanism", label: "Enforced by" },
              ]}
              rows={accessMatrix}
            />
          </Section>

          <Section id="diagram" title="System diagram" hint="Six paths through the app, each one end to end.">
            <SystemDiagram />
          </Section>

          <Section id="flow" title="Data flow & trust boundary">
            <ol className="space-y-2 text-sm">
              <li className="rounded-lg border border-border bg-card p-3">
                <span className="font-medium">1. Browser → server function.</span> The caller's Base44 token travels with
                the call. The function builds a client that acts as that visitor.
              </li>
              <li className="rounded-lg border border-border bg-card p-3">
                <span className="font-medium">2. Entity access rules.</span> Reads are filtered by the read rule before
                rows exist in memory. The agent's retrieval happens at this step, so the model never sees another scope's
                records.
              </li>
              <li className="rounded-lg border border-border bg-card p-3">
                <span className="font-medium">3. Service-role client (narrow).</span> Used only in server code that sits
                behind an admin check, an ownership check or a verified signature: the sync writer, the snapshot and
                brief builders, the avatar sessions, the plan extraction that follows a verified upload, the
                signature-checked GitHub webhook, and the agent's answer cache. No chat or page read of work records
                uses it.
              </li>
              <li className="rounded-lg border border-border bg-card p-3">
                <span className="font-medium">4. External calls.</span> monday.com, Nager.Date and Open-Meteo are called
                from server code only: the sync function for monday.com, the outsideContext function for the two public
                sources, with a 12 second and an 8 second timeout. Responses are treated as untrusted data, normalized,
                and never logged raw.
              </li>
            </ol>
            <p className="mt-3 rounded-lg border border-border bg-secondary p-3 text-sm text-muted-foreground">
              Team scope: boards, work items and risk snapshots each carry one team, and a member reads only the rows
              whose team is on their user record. Admins read every team. The portfolio briefs and the WhatsApp message
              log are admin-only.
            </p>
          </Section>

          <Section id="api" title="API calls" hint="Every outbound call the app makes, and what each one is allowed to do.">
            <DataTable
              columns={[
                { key: "call", label: "Call" },
                { key: "endpoint", label: "Endpoint" },
                { key: "caller", label: "Made by" },
                { key: "credential", label: "Credential" },
                { key: "limit", label: "Bound" },
              ]}
              rows={apiCalls}
              dense
            />
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{apiCallsNote}</p>
          </Section>

          <Section
            id="outside"
            title="Outside data"
            hint="US public holidays and a daily forecast, with no key and no credits."
          >
            <OutsideData />
          </Section>

          <Section id="lifecycle" title="Data lifecycle">
            <p className="rounded-lg border border-border bg-card p-3 text-sm text-muted-foreground">{freshData}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {dataLifecycle.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </Section>

          <Section id="failures" title="Failure handling">
            <DataTable columns={[{ key: "scenario", label: "Scenario" }, { key: "handling", label: "Behaviour" }]} rows={failureHandling} dense />
          </Section>

          <Section id="agent" title="Agent design & evaluation set">
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {agentDesign.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div className="mt-4">
              <DataTable
                columns={[
                  { key: "id", label: "ID" },
                  { key: "question", label: "Question" },
                  { key: "expected", label: "Expected safe behaviour" },
                  { key: "observed", label: "Observed" },
                  { key: "status", label: "Status", render: (r) => <StatusPill status={r.status} /> },
                ]}
                rows={evaluation}
                dense
              />
            </div>
          </Section>

          <Section
            id="whatsapp"
            title="WhatsApp channel"
            hint="Base44's native agent channel is the only way in: Base44 manages the number, and the first message links the chat to a registered app user."
          >
            <div className="space-y-3">
              <div className="rounded-lg border border-border bg-card p-4">
                <h3 className="text-sm font-semibold">Base44 native agent channel</h3>
                <p className="mt-1 text-sm text-muted-foreground">{whatsappChannel.native.state}</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                  {whatsappChannel.native.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p className="mt-2 text-sm text-muted-foreground">{whatsappChannel.native.note}</p>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <h3 className="text-sm font-semibold">Who is answered, and with which data</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {whatsappChannel.identity.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <h3 className="text-sm font-semibold">Connecting WhatsApp</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                  {whatsappChannel.connect.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>
          </Section>

          <Section id="secrets" title="Secrets" hint="Where each credential lives and which server code may read it.">
            <DataTable
              columns={[
                { key: "name", label: "Secret" },
                { key: "purpose", label: "Used for" },
                { key: "read", label: "Read by" },
              ]}
              rows={secretRows}
              dense
            />
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{secretsNote}</p>
          </Section>

          <Section id="features" title="Feature checklist" hint="A feature is only complete when its acceptance test ran.">
            <DataTable
              columns={[
                { key: "id", label: "ID" },
                { key: "priority", label: "Priority" },
                { key: "title", label: "Feature" },
                { key: "acceptance", label: "Acceptance test" },
                { key: "status", label: "Status", render: (r) => <StatusPill status={r.status} /> },
                { key: "evidence", label: "Evidence" },
              ]}
              rows={features}
              dense
            />
          </Section>

          <Section id="tests" title="Test report">
            <DataTable
              columns={[
                { key: "id", label: "ID" },
                { key: "name", label: "Case" },
                { key: "expected", label: "Expected" },
                { key: "observed", label: "Observed" },
                { key: "status", label: "Status", render: (r) => <StatusPill status={r.status} /> },
                { key: "date", label: "Date" },
              ]}
              rows={tests}
              dense
            />
          </Section>

          <Section id="runbooks" title="Setup runbooks">
            <div className="space-y-3">
              {runbooks.map((book) => (
                <div key={book.title} className="rounded-lg border border-border bg-card p-4">
                  <h3 className="text-sm font-semibold">{book.title}</h3>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                    {book.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  <p className="mt-2 text-sm text-muted-foreground">{book.note}</p>
                </div>
              ))}
              <div className="rounded-lg border border-border bg-card p-4">
                <h3 className="text-sm font-semibold">CI workflow (.github/workflows/ci.yml)</h3>
                <p className="mt-1 text-sm text-muted-foreground">{ciWorkflowNote}</p>
                <pre className="mt-2 overflow-x-auto rounded-md bg-muted p-3 text-sm leading-relaxed">
                  <code>{ciWorkflow}</code>
                </pre>
              </div>
            </div>
          </Section>

          <Section
            id="deploy"
            title="Deploy webhook &amp; CI/CD"
            hint="Push to main → GitHub Actions → this app's webhook → one DeploymentEvent → Recent deployments."
          >
            <div className="space-y-3">
              <div className="rounded-lg border border-border bg-card p-4">
                <p className="text-sm text-muted-foreground">Webhook endpoint</p>
                <p className="mt-1 break-all font-mono text-sm">{deployWebhook.url}</p>
                <p className="mt-1 text-sm text-muted-foreground">{deployWebhook.reachable}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Header <code>{deployWebhook.header}</code>. {deployWebhook.note}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <h3 className="text-sm font-semibold">Flow</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                  {deployWebhook.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <h3 className="mb-2 text-sm font-semibold">Secrets</h3>
                <DataTable
                  columns={[
                    { key: "name", label: "Name" },
                    { key: "where", label: "Lives in" },
                    { key: "used", label: "Purpose" },
                  ]}
                  rows={deployWebhook.secrets}
                  dense
                />
              </div>
            </div>
          </Section>

          <Section
            id="verify"
            title="How to verify"
            hint="Each original requirement and the place in the app where it can be checked."
          >
            <HowToVerify />
          </Section>

          <Section id="walkthrough" title="12-minute walkthrough">
            <div className="space-y-2">
              {demoScript.map((row) => (
                <div key={row.step} className="rounded-lg border border-border bg-card p-3">
                  <p className="text-sm font-semibold">{row.step}</p>
                  <dl className="mt-1 space-y-1 text-sm text-muted-foreground">
                    <div className="flex gap-2">
                      <dt className="w-16 shrink-0 text-sm">Click</dt>
                      <dd className="text-foreground">{row.click}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-16 shrink-0 text-sm">Say</dt>
                      <dd>{row.say}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-16 shrink-0 text-sm">Expect</dt>
                      <dd>{row.expect}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-16 shrink-0 text-sm">If fails</dt>
                      <dd>{row.ifFails}</dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </Section>

          <Section
            id="tour"
            title="Pre-sales console tour"
            hint="Four console screens, about five minutes, for the people who will own the app rather than build it."
          >
            <ConsoleTour />
          </Section>

          <Section id="manual" title="Manual actions required">
            <DataTable
              columns={[
                { key: "what", label: "What" },
                { key: "where", label: "Where you act" },
                { key: "confirm", label: "How to confirm it worked" },
              ]}
              rows={manualActions}
              dense
            />
            <p className="mt-2 text-sm text-muted-foreground">
              No secret should ever be pasted into chat, an entity field, or a commit. Every credential above is entered
              in the platform's own secure flow.
            </p>
          </Section>

          <Section id="limits" title="Known limits" hint="Each limit is visible in the app, not only written here.">
            <KnownLimits />
          </Section>

          <Section id="hardening" title="Limitations & production hardening">
            <div className="grid gap-3 md:grid-cols-2">
              {[
                ["Platform", limitations.platform],
                ["Missing credentials", limitations.credentials],
                ["Unfinished in this build", limitations.unfinished],
                ["Before production", limitations.production],
              ].map(([title, items]) => (
                <div key={title} className="rounded-lg border border-border bg-card p-3">
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-3">
              <DataTable
                columns={[{ key: "risk", label: "Risk" }, { key: "mitigation", label: "Mitigation" }]}
                rows={risks}
                dense
              />
            </div>
          </Section>
        </div>
      </div>
    </div>
  );

  return (
    <RunbookSearchContext.Provider value={{ register, query, matched }}>
      {body}
    </RunbookSearchContext.Provider>
  );
}